// Package httpapi は HTTP の入口（アダプター）。
// api.gen.go は contracts/openapi.yaml から oapi-codegen が作ったもの（手で直さない）。
// ここでは、リクエストをユースケースの引数に変え、結果を契約の型に変えるだけにする。
package httpapi

import (
	"context"
	"log/slog"
	"math"
	"net/http"
	"time"

	"github.com/google/uuid"
	openapi_types "github.com/oapi-codegen/runtime/types"

	"taskboard/backend/internal/app"
	"taskboard/backend/internal/auth"
	"taskboard/backend/internal/domain"
)

type Server struct {
	svc *app.Service
}

var _ StrictServerInterface = (*Server)(nil)

// NewHandler は、認証つきの業務 API と、認証なしのヘルスチェックをまとめた http.Handler を作る。
func NewHandler(svc *app.Service, v *auth.Verifier, ready func(context.Context) error, log *slog.Logger) http.Handler {
	onRequest, onResponse := errorHandlers(log)
	strict := NewStrictHandlerWithOptions(&Server{svc: svc}, nil, StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  onRequest,
		ResponseErrorHandlerFunc: onResponse,
	})
	api := HandlerWithOptions(strict, StdHTTPServerOptions{
		Middlewares:      []MiddlewareFunc{Authenticate(v, svc, log), limitBody},
		ErrorHandlerFunc: onRequest,
	})

	mux := http.NewServeMux()
	// liveness: プロセスが動いているか。readiness: DB に届くか（届かなければ振り分けから外してもらう）
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusNoContent) })
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := ready(ctx); err != nil {
			writeProblem(w, http.StatusServiceUnavailable, "not_ready", "データベースに届きません")
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
	mux.Handle("/v1/", api)

	return Recover(log)(RequestID(AccessLog(log)(mux)))
}

// limitBody は本文の大きさを 1 MiB までにする。
func limitBody(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		next.ServeHTTP(w, r)
	})
}

// ---- 変換

func toRolePtr(r *domain.ProjectRole) *ProjectRole {
	if r == nil {
		return nil
	}
	v := ProjectRole(*r)
	return &v
}

func toProject(pv domain.ProjectView, acc domain.Access) Project {
	perms := []Permission{}
	for _, p := range acc.Permissions() {
		perms = append(perms, Permission(p))
	}
	return Project{Id: pv.ID, Name: pv.Name, CreatedAt: pv.CreatedAt, MyRole: toRolePtr(pv.MyRole), Permissions: perms}
}

func toMember(m domain.Member) Member {
	out := Member{UserId: m.UserID, DisplayName: m.DisplayName, Role: ProjectRole(m.Role)}
	if m.Email != "" {
		out.Email = &m.Email
	}
	return out
}

func toTask(t domain.Task) Task {
	out := Task{
		Id: t.ID, ProjectId: t.ProjectID, Title: t.Title, Description: t.Description,
		Status: TaskStatus(t.Status), AssigneeId: t.AssigneeID, Version: t.Version,
		CreatedAt: t.CreatedAt, UpdatedAt: t.UpdatedAt,
	}
	if t.DueDate != nil {
		out.DueDate = &openapi_types.Date{Time: *t.DueDate}
	}
	return out
}

func fromDate(d *openapi_types.Date) *time.Time {
	if d == nil {
		return nil
	}
	return &d.Time
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

// ---- ハンドラー

func (s *Server) GetMe(ctx context.Context, _ GetMeRequestObject) (GetMeResponseObject, error) {
	p := principalFrom(ctx)
	u, err := s.svc.Me(ctx, actorFrom(ctx), p)
	if err != nil {
		return nil, err
	}
	me := GetMe200JSONResponse{Id: u.ID, DisplayName: u.DisplayName, Roles: p.Roles}
	if me.Roles == nil {
		me.Roles = []string{}
	}
	if u.Email != "" {
		me.Email = &u.Email
	}
	return me, nil
}

func (s *Server) ListProjects(ctx context.Context, _ ListProjectsRequestObject) (ListProjectsResponseObject, error) {
	list, err := s.svc.ListProjects(ctx, actorFrom(ctx))
	if err != nil {
		return nil, err
	}
	items := make([]ProjectSummary, 0, len(list))
	for _, pv := range list {
		items = append(items, ProjectSummary{Id: pv.ID, Name: pv.Name, CreatedAt: pv.CreatedAt, MyRole: toRolePtr(pv.MyRole)})
	}
	return ListProjects200JSONResponse{Items: items}, nil
}

func (s *Server) CreateProject(ctx context.Context, req CreateProjectRequestObject) (CreateProjectResponseObject, error) {
	pv, acc, err := s.svc.CreateProject(ctx, actorFrom(ctx), req.Body.Name)
	if err != nil {
		return nil, err
	}
	return CreateProject201JSONResponse(toProject(pv, acc)), nil
}

func (s *Server) GetProject(ctx context.Context, req GetProjectRequestObject) (GetProjectResponseObject, error) {
	pv, acc, err := s.svc.GetProject(ctx, actorFrom(ctx), req.ProjectId)
	if err != nil {
		return nil, err
	}
	return GetProject200JSONResponse(toProject(pv, acc)), nil
}

func (s *Server) DeleteProject(ctx context.Context, req DeleteProjectRequestObject) (DeleteProjectResponseObject, error) {
	if err := s.svc.DeleteProject(ctx, actorFrom(ctx), req.ProjectId); err != nil {
		return nil, err
	}
	return DeleteProject204Response{}, nil
}

func (s *Server) ListMembers(ctx context.Context, req ListMembersRequestObject) (ListMembersResponseObject, error) {
	list, err := s.svc.ListMembers(ctx, actorFrom(ctx), req.ProjectId)
	if err != nil {
		return nil, err
	}
	items := make([]Member, 0, len(list))
	for _, m := range list {
		items = append(items, toMember(m))
	}
	return ListMembers200JSONResponse{Items: items}, nil
}

func (s *Server) AddMember(ctx context.Context, req AddMemberRequestObject) (AddMemberResponseObject, error) {
	m, err := s.svc.AddMember(ctx, actorFrom(ctx), req.ProjectId, string(req.Body.Email), domain.ProjectRole(req.Body.Role))
	if err != nil {
		return nil, err
	}
	return AddMember201JSONResponse(toMember(m)), nil
}

func (s *Server) RemoveMember(ctx context.Context, req RemoveMemberRequestObject) (RemoveMemberResponseObject, error) {
	if err := s.svc.RemoveMember(ctx, actorFrom(ctx), req.ProjectId, uuid.UUID(req.UserId)); err != nil {
		return nil, err
	}
	return RemoveMember204Response{}, nil
}

func (s *Server) ListTasks(ctx context.Context, req ListTasksRequestObject) (ListTasksResponseObject, error) {
	list, err := s.svc.ListTasks(ctx, actorFrom(ctx), req.ProjectId)
	if err != nil {
		return nil, err
	}
	items := make([]Task, 0, len(list))
	for _, t := range list {
		items = append(items, toTask(t))
	}
	return ListTasks200JSONResponse{Items: items}, nil
}

func (s *Server) CreateTask(ctx context.Context, req CreateTaskRequestObject) (CreateTaskResponseObject, error) {
	b := req.Body
	t, err := s.svc.CreateTask(ctx, actorFrom(ctx), req.ProjectId, domain.TaskFields{
		Title: b.Title, Description: deref(b.Description), AssigneeID: b.AssigneeId, DueDate: fromDate(b.DueDate),
	})
	if err != nil {
		return nil, err
	}
	return CreateTask201JSONResponse(toTask(t)), nil
}

func (s *Server) UpdateTask(ctx context.Context, req UpdateTaskRequestObject) (UpdateTaskResponseObject, error) {
	b := req.Body
	if b.Version < 1 || b.Version > math.MaxInt32 {
		return nil, domain.Invalid("invalid_version", "version が正しくありません")
	}
	t, err := s.svc.UpdateTask(ctx, actorFrom(ctx), req.ProjectId, req.TaskId, b.Version, domain.TaskFields{
		Title: b.Title, Description: b.Description, Status: domain.TaskStatus(b.Status),
		AssigneeID: b.AssigneeId, DueDate: fromDate(b.DueDate),
	})
	if err != nil {
		return nil, err
	}
	return UpdateTask200JSONResponse(toTask(t)), nil
}

func (s *Server) DeleteTask(ctx context.Context, req DeleteTaskRequestObject) (DeleteTaskResponseObject, error) {
	if err := s.svc.DeleteTask(ctx, actorFrom(ctx), req.ProjectId, req.TaskId); err != nil {
		return nil, err
	}
	return DeleteTask204Response{}, nil
}

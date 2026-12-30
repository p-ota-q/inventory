// Package postgres は app.Store を PostgreSQL で実装する（アダプター）。
// SQL は queries/ に書き、sqlc が作った sqlcgen を通して実行する。
package postgres

import (
	"context"
	"embed"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"taskboard/backend/internal/app"
	"taskboard/backend/internal/domain"
	"taskboard/backend/internal/postgres/sqlcgen"
)

// Migrations は goose で流すマイグレーション。バイナリに埋め込み、`api migrate` で流す。
//
//go:embed migrations/*.sql
var Migrations embed.FS

type Store struct {
	pool *pgxpool.Pool
	q    *sqlcgen.Queries
	tx   pgx.Tx
}

var _ app.Store = (*Store)(nil)

func NewStore(pool *pgxpool.Pool) *Store {
	return &Store{pool: pool, q: sqlcgen.New(pool)}
}

func (s *Store) InTx(ctx context.Context, fn func(app.Store) error) error {
	if s.tx != nil {
		return fn(s) // すでにトランザクションの中
	}
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		return fn(&Store{pool: s.pool, q: s.q.WithTx(tx), tx: tx})
	})
}

// noRows は pgx の「行が無い」を、ドメインの ErrNoRows に置き換える。
func noRows(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.ErrNoRows
	}
	return err
}

// ---- ユーザー

func toUser(u sqlcgen.User) domain.User {
	return domain.User{ID: u.ID, Subject: u.Subject, DisplayName: u.DisplayName, Email: u.Email.String}
}

func text(s string) pgtype.Text { return pgtype.Text{String: s, Valid: s != ""} }

func (s *Store) UserBySubject(ctx context.Context, subject string) (domain.User, error) {
	u, err := s.q.GetUserBySubject(ctx, subject)
	return toUser(u), noRows(err)
}

func (s *Store) CreateUser(ctx context.Context, subject, displayName, email string) (domain.User, error) {
	u, err := s.q.InsertUser(ctx, sqlcgen.InsertUserParams{Subject: subject, DisplayName: displayName, Email: text(email)})
	return toUser(u), err
}

func (s *Store) UpdateUserProfile(ctx context.Context, id uuid.UUID, displayName, email string) (domain.User, error) {
	u, err := s.q.UpdateUserProfile(ctx, sqlcgen.UpdateUserProfileParams{ID: id, DisplayName: displayName, Email: text(email)})
	return toUser(u), noRows(err)
}

func (s *Store) FindUsersByEmail(ctx context.Context, email string) ([]domain.User, error) {
	rows, err := s.q.FindUsersByEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	users := make([]domain.User, 0, len(rows))
	for _, u := range rows {
		users = append(users, toUser(u))
	}
	return users, nil
}

// ---- プロジェクト

func rolePtr(t pgtype.Text) *domain.ProjectRole {
	if !t.Valid {
		return nil
	}
	r := domain.ProjectRole(t.String)
	return &r
}

func (s *Store) ListProjects(ctx context.Context, userID uuid.UUID, all bool) ([]domain.ProjectView, error) {
	var out []domain.ProjectView
	if all {
		rows, err := s.q.ListAllProjects(ctx, userID)
		if err != nil {
			return nil, err
		}
		for _, r := range rows {
			out = append(out, domain.ProjectView{
				Project: domain.Project{ID: r.ID, Name: r.Name, CreatedAt: r.CreatedAt.Time},
				MyRole:  rolePtr(r.Role),
			})
		}
		return out, nil
	}
	rows, err := s.q.ListProjectsForUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	for _, r := range rows {
		role := domain.ProjectRole(r.Role)
		out = append(out, domain.ProjectView{
			Project: domain.Project{ID: r.ID, Name: r.Name, CreatedAt: r.CreatedAt.Time},
			MyRole:  &role,
		})
	}
	return out, nil
}

func (s *Store) ProjectView(ctx context.Context, projectID, userID uuid.UUID) (domain.ProjectView, error) {
	r, err := s.q.GetProjectWithRole(ctx, sqlcgen.GetProjectWithRoleParams{ID: projectID, UserID: userID})
	if err != nil {
		return domain.ProjectView{}, noRows(err)
	}
	return domain.ProjectView{
		Project: domain.Project{ID: r.ID, Name: r.Name, CreatedAt: r.CreatedAt.Time},
		MyRole:  rolePtr(r.Role),
	}, nil
}

func (s *Store) LockProject(ctx context.Context, projectID uuid.UUID) error {
	if s.tx == nil {
		return fmt.Errorf("LockProject はトランザクションの中で呼ぶ")
	}
	_, err := s.q.LockProject(ctx, projectID)
	return noRows(err)
}

func (s *Store) CreateProject(ctx context.Context, name string, createdBy uuid.UUID) (domain.Project, error) {
	p, err := s.q.InsertProject(ctx, sqlcgen.InsertProjectParams{Name: name, CreatedBy: createdBy})
	return domain.Project{ID: p.ID, Name: p.Name, CreatedAt: p.CreatedAt.Time}, err
}

func (s *Store) DeleteProject(ctx context.Context, projectID uuid.UUID) (bool, error) {
	n, err := s.q.DeleteProject(ctx, projectID)
	return n > 0, err
}

// ---- メンバー

func (s *Store) AddMember(ctx context.Context, projectID, userID uuid.UUID, role domain.ProjectRole) (bool, error) {
	n, err := s.q.InsertMember(ctx, sqlcgen.InsertMemberParams{ProjectID: projectID, UserID: userID, Role: string(role)})
	return n > 0, err
}

func (s *Store) ListMembers(ctx context.Context, projectID uuid.UUID) ([]domain.Member, error) {
	rows, err := s.q.ListMembers(ctx, projectID)
	if err != nil {
		return nil, err
	}
	out := make([]domain.Member, 0, len(rows))
	for _, r := range rows {
		out = append(out, domain.Member{
			UserID: r.UserID, DisplayName: r.DisplayName, Email: r.Email.String, Role: domain.ProjectRole(r.Role),
		})
	}
	return out, nil
}

func (s *Store) MemberRole(ctx context.Context, projectID, userID uuid.UUID) (domain.ProjectRole, error) {
	r, err := s.q.GetMemberRole(ctx, sqlcgen.GetMemberRoleParams{ProjectID: projectID, UserID: userID})
	return domain.ProjectRole(r), noRows(err)
}

func (s *Store) CountOwners(ctx context.Context, projectID uuid.UUID) (int, error) {
	n, err := s.q.CountOwners(ctx, projectID)
	return int(n), err
}

func (s *Store) RemoveMember(ctx context.Context, projectID, userID uuid.UUID) (bool, error) {
	n, err := s.q.DeleteMember(ctx, sqlcgen.DeleteMemberParams{ProjectID: projectID, UserID: userID})
	return n > 0, err
}

func (s *Store) UnassignTasksOf(ctx context.Context, projectID, userID uuid.UUID) error {
	return s.q.UnassignTasksOf(ctx, sqlcgen.UnassignTasksOfParams{
		ProjectID: projectID, AssigneeID: uuid.NullUUID{UUID: userID, Valid: true},
	})
}

// ---- タスク

func nullUUID(id *uuid.UUID) uuid.NullUUID {
	if id == nil {
		return uuid.NullUUID{}
	}
	return uuid.NullUUID{UUID: *id, Valid: true}
}

func date(t *time.Time) pgtype.Date {
	if t == nil {
		return pgtype.Date{}
	}
	return pgtype.Date{Time: *t, Valid: true}
}

func toTask(t sqlcgen.Task) domain.Task {
	out := domain.Task{
		ID: t.ID, ProjectID: t.ProjectID, Title: t.Title, Description: t.Description,
		Status: domain.TaskStatus(t.Status), Version: int(t.Version),
		CreatedAt: t.CreatedAt.Time, UpdatedAt: t.UpdatedAt.Time,
	}
	if t.AssigneeID.Valid {
		id := t.AssigneeID.UUID
		out.AssigneeID = &id
	}
	if t.DueDate.Valid {
		d := t.DueDate.Time
		out.DueDate = &d
	}
	return out
}

func (s *Store) ListTasks(ctx context.Context, projectID uuid.UUID) ([]domain.Task, error) {
	rows, err := s.q.ListTasks(ctx, projectID)
	if err != nil {
		return nil, err
	}
	out := make([]domain.Task, 0, len(rows))
	for _, t := range rows {
		out = append(out, toTask(t))
	}
	return out, nil
}

func (s *Store) GetTask(ctx context.Context, projectID, taskID uuid.UUID) (domain.Task, error) {
	t, err := s.q.GetTask(ctx, sqlcgen.GetTaskParams{ProjectID: projectID, ID: taskID})
	return toTask(t), noRows(err)
}

func (s *Store) CreateTask(ctx context.Context, projectID, createdBy uuid.UUID, f domain.TaskFields) (domain.Task, error) {
	t, err := s.q.InsertTask(ctx, sqlcgen.InsertTaskParams{
		ProjectID: projectID, Title: f.Title, Description: f.Description,
		AssigneeID: nullUUID(f.AssigneeID), DueDate: date(f.DueDate), CreatedBy: createdBy,
	})
	return toTask(t), err
}

func (s *Store) UpdateTask(ctx context.Context, projectID, taskID uuid.UUID, version int, f domain.TaskFields) (domain.Task, error) {
	t, err := s.q.UpdateTask(ctx, sqlcgen.UpdateTaskParams{
		ProjectID: projectID, ID: taskID, Version: int32(version),
		Title: f.Title, Description: f.Description, Status: string(f.Status),
		AssigneeID: nullUUID(f.AssigneeID), DueDate: date(f.DueDate),
	})
	return toTask(t), noRows(err)
}

func (s *Store) DeleteTask(ctx context.Context, projectID, taskID uuid.UUID) (bool, error) {
	n, err := s.q.DeleteTask(ctx, sqlcgen.DeleteTaskParams{ProjectID: projectID, ID: taskID})
	return n > 0, err
}

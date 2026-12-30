package app

import (
	"context"
	"errors"
	"slices"

	"github.com/google/uuid"

	"taskboard/backend/internal/domain"
)

// Service はユースケースの入口。HTTP の層はこれだけを呼ぶ。
type Service struct {
	store     Store
	adminRole string
}

func NewService(store Store, adminRole string) *Service {
	return &Service{store: store, adminRole: adminRole}
}

// ---- ユーザー

// ResolveActor は、トークンの主体を業務のユーザーに結びつける。初めての人はここで登録する（JIT）。
func (s *Service) ResolveActor(ctx context.Context, p Principal) (domain.Actor, error) {
	u, err := s.store.UserBySubject(ctx, p.Subject)
	if errors.Is(err, domain.ErrNoRows) {
		u, err = s.store.CreateUser(ctx, p.Subject, displayName(p), p.Email)
	}
	if err != nil {
		return domain.Actor{}, err
	}
	return domain.Actor{UserID: u.ID, Admin: slices.Contains(p.Roles, s.adminRole)}, nil
}

// Me は自分の情報を返す。IdP 側で名前やメールが変わっていたら、写しを更新する。
func (s *Service) Me(ctx context.Context, actor domain.Actor, p Principal) (domain.User, error) {
	u, err := s.store.UserBySubject(ctx, p.Subject)
	if err != nil {
		return domain.User{}, err
	}
	if name := displayName(p); u.DisplayName != name || u.Email != p.Email {
		return s.store.UpdateUserProfile(ctx, actor.UserID, name, p.Email)
	}
	return u, nil
}

func displayName(p Principal) string {
	switch {
	case p.Name != "":
		return p.Name
	case p.Email != "":
		return p.Email
	}
	return p.Subject
}

// ---- 認可

// access は、プロジェクトに対する権限を調べる。見えないプロジェクトは「無い」と答える（存在を漏らさない）。
// need が空でなければ、その操作の権限も確かめる。
func (s *Service) access(ctx context.Context, st Store, actor domain.Actor, projectID uuid.UUID, need domain.Permission) (domain.ProjectView, domain.Access, error) {
	pv, err := st.ProjectView(ctx, projectID, actor.UserID)
	if errors.Is(err, domain.ErrNoRows) {
		return pv, domain.Access{}, errProjectNotFound
	}
	if err != nil {
		return pv, domain.Access{}, err
	}
	acc := domain.Access{Role: pv.MyRole, Admin: actor.Admin}
	if !acc.CanRead() {
		return pv, acc, errProjectNotFound
	}
	if need != "" && !acc.Can(need) {
		return pv, acc, domain.Forbidden("forbidden", "この操作をする権限がありません")
	}
	return pv, acc, nil
}

var errProjectNotFound = domain.NotFound("project_not_found", "プロジェクトが見つかりません")

// ---- プロジェクト

func (s *Service) ListProjects(ctx context.Context, actor domain.Actor) ([]domain.ProjectView, error) {
	return s.store.ListProjects(ctx, actor.UserID, actor.Admin)
}

func (s *Service) CreateProject(ctx context.Context, actor domain.Actor, name string) (domain.ProjectView, domain.Access, error) {
	name, err := domain.NormalizeProjectName(name)
	if err != nil {
		return domain.ProjectView{}, domain.Access{}, err
	}
	var p domain.Project
	err = s.store.InTx(ctx, func(st Store) error {
		var err error
		if p, err = st.CreateProject(ctx, name, actor.UserID); err != nil {
			return err
		}
		_, err = st.AddMember(ctx, p.ID, actor.UserID, domain.RoleOwner)
		return err
	})
	if err != nil {
		return domain.ProjectView{}, domain.Access{}, err
	}
	owner := domain.RoleOwner
	return domain.ProjectView{Project: p, MyRole: &owner}, domain.Access{Role: &owner, Admin: actor.Admin}, nil
}

func (s *Service) GetProject(ctx context.Context, actor domain.Actor, projectID uuid.UUID) (domain.ProjectView, domain.Access, error) {
	return s.access(ctx, s.store, actor, projectID, "")
}

func (s *Service) DeleteProject(ctx context.Context, actor domain.Actor, projectID uuid.UUID) error {
	if _, _, err := s.access(ctx, s.store, actor, projectID, domain.PermProjectDelete); err != nil {
		return err
	}
	_, err := s.store.DeleteProject(ctx, projectID)
	return err
}

// ---- メンバー

func (s *Service) ListMembers(ctx context.Context, actor domain.Actor, projectID uuid.UUID) ([]domain.Member, error) {
	if _, _, err := s.access(ctx, s.store, actor, projectID, ""); err != nil {
		return nil, err
	}
	return s.store.ListMembers(ctx, projectID)
}

func (s *Service) AddMember(ctx context.Context, actor domain.Actor, projectID uuid.UUID, email string, role domain.ProjectRole) (domain.Member, error) {
	if _, err := domain.ParseProjectRole(string(role)); err != nil {
		return domain.Member{}, err
	}
	if _, _, err := s.access(ctx, s.store, actor, projectID, domain.PermMemberManage); err != nil {
		return domain.Member{}, err
	}
	users, err := s.store.FindUsersByEmail(ctx, email)
	if err != nil {
		return domain.Member{}, err
	}
	switch len(users) {
	case 0:
		return domain.Member{}, domain.NotFound("user_not_found", "そのメールアドレスの人は、まだ一度もログインしていません")
	case 1:
	default:
		return domain.Member{}, domain.Conflict("ambiguous_email", "同じメールアドレスの人が複数います")
	}
	u := users[0]
	added, err := s.store.AddMember(ctx, projectID, u.ID, role)
	if err != nil {
		return domain.Member{}, err
	}
	if !added {
		return domain.Member{}, domain.Conflict("already_member", "すでにメンバーです")
	}
	return domain.Member{UserID: u.ID, DisplayName: u.DisplayName, Email: u.Email, Role: role}, nil
}

func (s *Service) RemoveMember(ctx context.Context, actor domain.Actor, projectID, userID uuid.UUID) error {
	return s.store.InTx(ctx, func(st Store) error {
		if _, _, err := s.access(ctx, st, actor, projectID, domain.PermMemberManage); err != nil {
			return err
		}
		// 同時に 2 人のオーナーが互いを外して、オーナーが 0 人になるのを防ぐ
		if err := st.LockProject(ctx, projectID); err != nil {
			return err
		}
		role, err := st.MemberRole(ctx, projectID, userID)
		if errors.Is(err, domain.ErrNoRows) {
			return domain.NotFound("member_not_found", "メンバーが見つかりません")
		}
		if err != nil {
			return err
		}
		if role == domain.RoleOwner {
			n, err := st.CountOwners(ctx, projectID)
			if err != nil {
				return err
			}
			if n <= 1 {
				return domain.Conflict("last_owner", "最後のオーナーは外せません")
			}
		}
		if _, err := st.RemoveMember(ctx, projectID, userID); err != nil {
			return err
		}
		return st.UnassignTasksOf(ctx, projectID, userID)
	})
}

// ---- タスク

func (s *Service) ListTasks(ctx context.Context, actor domain.Actor, projectID uuid.UUID) ([]domain.Task, error) {
	if _, _, err := s.access(ctx, s.store, actor, projectID, ""); err != nil {
		return nil, err
	}
	return s.store.ListTasks(ctx, projectID)
}

func (s *Service) CreateTask(ctx context.Context, actor domain.Actor, projectID uuid.UUID, f domain.TaskFields) (domain.Task, error) {
	f.Status = domain.StatusTodo
	f, err := f.Normalize()
	if err != nil {
		return domain.Task{}, err
	}
	if _, _, err := s.access(ctx, s.store, actor, projectID, domain.PermTaskCreate); err != nil {
		return domain.Task{}, err
	}
	if err := s.checkAssignee(ctx, projectID, f.AssigneeID); err != nil {
		return domain.Task{}, err
	}
	return s.store.CreateTask(ctx, projectID, actor.UserID, f)
}

func (s *Service) UpdateTask(ctx context.Context, actor domain.Actor, projectID, taskID uuid.UUID, version int, f domain.TaskFields) (domain.Task, error) {
	f, err := f.Normalize()
	if err != nil {
		return domain.Task{}, err
	}
	if _, _, err := s.access(ctx, s.store, actor, projectID, domain.PermTaskUpdate); err != nil {
		return domain.Task{}, err
	}
	if err := s.checkAssignee(ctx, projectID, f.AssigneeID); err != nil {
		return domain.Task{}, err
	}
	t, err := s.store.UpdateTask(ctx, projectID, taskID, version, f)
	if errors.Is(err, domain.ErrNoRows) {
		// 無いのか、ほかの人が先に書き換えたのかを分けて返す
		if _, getErr := s.store.GetTask(ctx, projectID, taskID); errors.Is(getErr, domain.ErrNoRows) {
			return domain.Task{}, errTaskNotFound
		}
		return domain.Task{}, domain.Conflict("version_mismatch", "ほかの人が先に書き換えました。読み込み直してください")
	}
	return t, err
}

func (s *Service) DeleteTask(ctx context.Context, actor domain.Actor, projectID, taskID uuid.UUID) error {
	if _, _, err := s.access(ctx, s.store, actor, projectID, domain.PermTaskDelete); err != nil {
		return err
	}
	ok, err := s.store.DeleteTask(ctx, projectID, taskID)
	if err != nil {
		return err
	}
	if !ok {
		return errTaskNotFound
	}
	return nil
}

var errTaskNotFound = domain.NotFound("task_not_found", "タスクが見つかりません")

// checkAssignee は、担当者がそのプロジェクトのメンバーかを確かめる。
func (s *Service) checkAssignee(ctx context.Context, projectID uuid.UUID, assignee *uuid.UUID) error {
	if assignee == nil {
		return nil
	}
	_, err := s.store.MemberRole(ctx, projectID, *assignee)
	if errors.Is(err, domain.ErrNoRows) {
		return domain.Invalid("invalid_assignee", "担当者はプロジェクトのメンバーから選んでください")
	}
	return err
}

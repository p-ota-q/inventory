// Package app はユースケース（アプリケーションサービス）。
// 「誰が・何を・どのプロジェクトに」を受け取り、認可を確かめてから、ドメインとリポジトリを組み合わせる。
// データベースの種類には依存しない（Store を通して読み書きする）。
package app

import (
	"context"

	"github.com/google/uuid"

	"taskboard/backend/internal/domain"
)

// Store は永続化の口（ポート）。実装は postgres パッケージにある。
// 「無い」ときは domain.ErrNoRows を返す。
type Store interface {
	// InTx は fn を 1 つのトランザクションで実行する。fn に渡す Store を使うこと。
	InTx(ctx context.Context, fn func(Store) error) error

	UserBySubject(ctx context.Context, subject string) (domain.User, error)
	CreateUser(ctx context.Context, subject, displayName, email string) (domain.User, error)
	UpdateUserProfile(ctx context.Context, id uuid.UUID, displayName, email string) (domain.User, error)
	FindUsersByEmail(ctx context.Context, email string) ([]domain.User, error)

	ListProjects(ctx context.Context, userID uuid.UUID, all bool) ([]domain.ProjectView, error)
	ProjectView(ctx context.Context, projectID, userID uuid.UUID) (domain.ProjectView, error)
	LockProject(ctx context.Context, projectID uuid.UUID) error
	CreateProject(ctx context.Context, name string, createdBy uuid.UUID) (domain.Project, error)
	DeleteProject(ctx context.Context, projectID uuid.UUID) (bool, error)

	AddMember(ctx context.Context, projectID, userID uuid.UUID, role domain.ProjectRole) (bool, error)
	ListMembers(ctx context.Context, projectID uuid.UUID) ([]domain.Member, error)
	MemberRole(ctx context.Context, projectID, userID uuid.UUID) (domain.ProjectRole, error)
	CountOwners(ctx context.Context, projectID uuid.UUID) (int, error)
	RemoveMember(ctx context.Context, projectID, userID uuid.UUID) (bool, error)
	UnassignTasksOf(ctx context.Context, projectID, userID uuid.UUID) error

	ListTasks(ctx context.Context, projectID uuid.UUID) ([]domain.Task, error)
	GetTask(ctx context.Context, projectID, taskID uuid.UUID) (domain.Task, error)
	CreateTask(ctx context.Context, projectID, createdBy uuid.UUID, f domain.TaskFields) (domain.Task, error)
	// UpdateTask は version が合うときだけ書き換える。合わない・無いときは domain.ErrNoRows。
	UpdateTask(ctx context.Context, projectID, taskID uuid.UUID, version int, f domain.TaskFields) (domain.Task, error)
	DeleteTask(ctx context.Context, projectID, taskID uuid.UUID) (bool, error)
}

// Principal は、検証済みのアクセストークンから取り出した主体の情報（認証の結果）。
type Principal struct {
	Subject string
	Name    string
	Email   string
	Roles   []string
}

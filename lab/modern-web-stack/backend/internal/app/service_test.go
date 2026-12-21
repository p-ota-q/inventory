package app_test

import (
	"context"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"taskboard/backend/internal/app"
	"taskboard/backend/internal/domain"
)

// memStore はテスト用の、メモリーに持つ Store。トランザクションは無視する。
type memStore struct {
	users    map[uuid.UUID]domain.User
	projects map[uuid.UUID]domain.Project
	members  map[uuid.UUID]map[uuid.UUID]domain.ProjectRole
	tasks    map[uuid.UUID]domain.Task
}

func newMemStore() *memStore {
	return &memStore{
		users:    map[uuid.UUID]domain.User{},
		projects: map[uuid.UUID]domain.Project{},
		members:  map[uuid.UUID]map[uuid.UUID]domain.ProjectRole{},
		tasks:    map[uuid.UUID]domain.Task{},
	}
}

func (m *memStore) InTx(_ context.Context, fn func(app.Store) error) error { return fn(m) }

func (m *memStore) UserBySubject(_ context.Context, sub string) (domain.User, error) {
	for _, u := range m.users {
		if u.Subject == sub {
			return u, nil
		}
	}
	return domain.User{}, domain.ErrNoRows
}

func (m *memStore) CreateUser(_ context.Context, sub, name, email string) (domain.User, error) {
	u := domain.User{ID: uuid.New(), Subject: sub, DisplayName: name, Email: email}
	m.users[u.ID] = u
	return u, nil
}

func (m *memStore) UpdateUserProfile(_ context.Context, id uuid.UUID, name, email string) (domain.User, error) {
	u := m.users[id]
	u.DisplayName, u.Email = name, email
	m.users[id] = u
	return u, nil
}

func (m *memStore) FindUsersByEmail(_ context.Context, email string) ([]domain.User, error) {
	var out []domain.User
	for _, u := range m.users {
		if strings.EqualFold(u.Email, email) {
			out = append(out, u)
		}
	}
	return out, nil
}

func (m *memStore) view(p domain.Project, userID uuid.UUID) domain.ProjectView {
	pv := domain.ProjectView{Project: p}
	if r, ok := m.members[p.ID][userID]; ok {
		pv.MyRole = &r
	}
	return pv
}

func (m *memStore) ListProjects(_ context.Context, userID uuid.UUID, all bool) ([]domain.ProjectView, error) {
	var out []domain.ProjectView
	for _, p := range m.projects {
		if pv := m.view(p, userID); all || pv.MyRole != nil {
			out = append(out, pv)
		}
	}
	return out, nil
}

func (m *memStore) ProjectView(_ context.Context, projectID, userID uuid.UUID) (domain.ProjectView, error) {
	p, ok := m.projects[projectID]
	if !ok {
		return domain.ProjectView{}, domain.ErrNoRows
	}
	return m.view(p, userID), nil
}

func (m *memStore) LockProject(context.Context, uuid.UUID) error { return nil }

func (m *memStore) CreateProject(_ context.Context, name string, _ uuid.UUID) (domain.Project, error) {
	p := domain.Project{ID: uuid.New(), Name: name, CreatedAt: time.Now()}
	m.projects[p.ID] = p
	m.members[p.ID] = map[uuid.UUID]domain.ProjectRole{}
	return p, nil
}

func (m *memStore) DeleteProject(_ context.Context, id uuid.UUID) (bool, error) {
	_, ok := m.projects[id]
	delete(m.projects, id)
	return ok, nil
}

func (m *memStore) AddMember(_ context.Context, projectID, userID uuid.UUID, role domain.ProjectRole) (bool, error) {
	if _, ok := m.members[projectID][userID]; ok {
		return false, nil
	}
	m.members[projectID][userID] = role
	return true, nil
}

func (m *memStore) ListMembers(_ context.Context, projectID uuid.UUID) ([]domain.Member, error) {
	var out []domain.Member
	for id, r := range m.members[projectID] {
		out = append(out, domain.Member{UserID: id, DisplayName: m.users[id].DisplayName, Role: r})
	}
	return out, nil
}

func (m *memStore) MemberRole(_ context.Context, projectID, userID uuid.UUID) (domain.ProjectRole, error) {
	r, ok := m.members[projectID][userID]
	if !ok {
		return "", domain.ErrNoRows
	}
	return r, nil
}

func (m *memStore) CountOwners(_ context.Context, projectID uuid.UUID) (int, error) {
	n := 0
	for _, r := range m.members[projectID] {
		if r == domain.RoleOwner {
			n++
		}
	}
	return n, nil
}

func (m *memStore) RemoveMember(_ context.Context, projectID, userID uuid.UUID) (bool, error) {
	_, ok := m.members[projectID][userID]
	delete(m.members[projectID], userID)
	return ok, nil
}

func (m *memStore) UnassignTasksOf(_ context.Context, projectID, userID uuid.UUID) error {
	for id, t := range m.tasks {
		if t.ProjectID == projectID && t.AssigneeID != nil && *t.AssigneeID == userID {
			t.AssigneeID = nil
			m.tasks[id] = t
		}
	}
	return nil
}

func (m *memStore) ListTasks(_ context.Context, projectID uuid.UUID) ([]domain.Task, error) {
	var out []domain.Task
	for _, t := range m.tasks {
		if t.ProjectID == projectID {
			out = append(out, t)
		}
	}
	return out, nil
}

func (m *memStore) GetTask(_ context.Context, projectID, taskID uuid.UUID) (domain.Task, error) {
	t, ok := m.tasks[taskID]
	if !ok || t.ProjectID != projectID {
		return domain.Task{}, domain.ErrNoRows
	}
	return t, nil
}

func (m *memStore) CreateTask(_ context.Context, projectID, _ uuid.UUID, f domain.TaskFields) (domain.Task, error) {
	t := domain.Task{ID: uuid.New(), ProjectID: projectID, Title: f.Title, Status: f.Status, AssigneeID: f.AssigneeID, Version: 1}
	m.tasks[t.ID] = t
	return t, nil
}

func (m *memStore) UpdateTask(_ context.Context, projectID, taskID uuid.UUID, version int, f domain.TaskFields) (domain.Task, error) {
	t, ok := m.tasks[taskID]
	if !ok || t.ProjectID != projectID || t.Version != version {
		return domain.Task{}, domain.ErrNoRows
	}
	t.Title, t.Status, t.AssigneeID, t.Version = f.Title, f.Status, f.AssigneeID, t.Version+1
	m.tasks[taskID] = t
	return t, nil
}

func (m *memStore) DeleteTask(_ context.Context, projectID, taskID uuid.UUID) (bool, error) {
	t, ok := m.tasks[taskID]
	if !ok || t.ProjectID != projectID {
		return false, nil
	}
	delete(m.tasks, taskID)
	return true, nil
}

// ---- テスト

type fixture struct {
	svc                 *app.Service
	alice, bob, outside domain.Actor
	admin               domain.Actor
	project             uuid.UUID
}

func setup(t *testing.T) fixture {
	t.Helper()
	ctx := context.Background()
	svc := app.NewService(newMemStore(), "taskboard-admin")
	actor := func(sub, email string, roles ...string) domain.Actor {
		a, err := svc.ResolveActor(ctx, app.Principal{Subject: sub, Name: sub, Email: email, Roles: roles})
		if err != nil {
			t.Fatal(err)
		}
		return a
	}
	f := fixture{
		svc:     svc,
		alice:   actor("alice", "alice@example.com"),
		bob:     actor("bob", "bob@example.com"),
		outside: actor("mallory", "mallory@example.com"),
		admin:   actor("admin", "admin@example.com", "taskboard-admin"),
	}
	pv, _, err := svc.CreateProject(ctx, f.alice, "  リリース準備 ")
	if err != nil {
		t.Fatal(err)
	}
	if pv.Name != "リリース準備" {
		t.Errorf("名前の空白が落ちていない: %q", pv.Name)
	}
	f.project = pv.ID
	if _, err := svc.AddMember(ctx, f.alice, f.project, "BOB@example.com", domain.RoleViewer); err != nil {
		t.Fatal(err)
	}
	return f
}

func wantKind(t *testing.T, err error, kind domain.Kind) {
	t.Helper()
	e, ok := domain.AsError(err)
	if !ok || e.Kind != kind {
		t.Fatalf("エラーの種類が違う: got %v, want kind %d", err, kind)
	}
}

func TestOutsiderCannotSeeProject(t *testing.T) {
	f := setup(t)
	_, _, err := f.svc.GetProject(context.Background(), f.outside, f.project)
	// 403 ではなく 404。プロジェクトがあること自体を知らせない
	wantKind(t, err, domain.KindNotFound)
}

func TestViewerCannotCreateTask(t *testing.T) {
	f := setup(t)
	_, err := f.svc.CreateTask(context.Background(), f.bob, f.project, domain.TaskFields{Title: "やること"})
	wantKind(t, err, domain.KindForbidden)
}

func TestAdminCanReadButNotWrite(t *testing.T) {
	f := setup(t)
	ctx := context.Background()
	if _, _, err := f.svc.GetProject(ctx, f.admin, f.project); err != nil {
		t.Fatalf("管理者が読めない: %v", err)
	}
	_, err := f.svc.CreateTask(ctx, f.admin, f.project, domain.TaskFields{Title: "やること"})
	wantKind(t, err, domain.KindForbidden)
}

func TestAssigneeMustBeMember(t *testing.T) {
	f := setup(t)
	_, err := f.svc.CreateTask(context.Background(), f.alice, f.project, domain.TaskFields{Title: "x", AssigneeID: &f.outside.UserID})
	wantKind(t, err, domain.KindInvalid)
}

func TestUpdateTaskVersionConflict(t *testing.T) {
	f := setup(t)
	ctx := context.Background()
	task, err := f.svc.CreateTask(ctx, f.alice, f.project, domain.TaskFields{Title: "x"})
	if err != nil {
		t.Fatal(err)
	}
	fields := domain.TaskFields{Title: "y", Status: domain.StatusDoing}
	if _, err := f.svc.UpdateTask(ctx, f.alice, f.project, task.ID, task.Version, fields); err != nil {
		t.Fatal(err)
	}
	// 古い version のままもう一度書き換えると 409
	_, err = f.svc.UpdateTask(ctx, f.alice, f.project, task.ID, task.Version, fields)
	wantKind(t, err, domain.KindConflict)
	// 無いタスクは 404
	_, err = f.svc.UpdateTask(ctx, f.alice, f.project, uuid.New(), 1, fields)
	wantKind(t, err, domain.KindNotFound)
}

func TestCannotRemoveLastOwner(t *testing.T) {
	f := setup(t)
	err := f.svc.RemoveMember(context.Background(), f.alice, f.project, f.alice.UserID)
	wantKind(t, err, domain.KindConflict)
}

func TestRemoveMemberUnassignsTasks(t *testing.T) {
	f := setup(t)
	ctx := context.Background()
	task, err := f.svc.CreateTask(ctx, f.alice, f.project, domain.TaskFields{Title: "x", AssigneeID: &f.bob.UserID})
	if err != nil {
		t.Fatal(err)
	}
	if err := f.svc.RemoveMember(ctx, f.alice, f.project, f.bob.UserID); err != nil {
		t.Fatal(err)
	}
	tasks, _ := f.svc.ListTasks(ctx, f.alice, f.project)
	if len(tasks) != 1 || tasks[0].ID != task.ID || tasks[0].AssigneeID != nil {
		t.Errorf("担当が外れていない: %+v", tasks)
	}
}

func TestAddMemberErrors(t *testing.T) {
	f := setup(t)
	ctx := context.Background()
	_, err := f.svc.AddMember(ctx, f.alice, f.project, "nobody@example.com", domain.RoleEditor)
	wantKind(t, err, domain.KindNotFound)
	_, err = f.svc.AddMember(ctx, f.alice, f.project, "bob@example.com", domain.RoleEditor)
	wantKind(t, err, domain.KindConflict)
	_, err = f.svc.AddMember(ctx, f.bob, f.project, "mallory@example.com", domain.RoleEditor)
	wantKind(t, err, domain.KindForbidden)
}

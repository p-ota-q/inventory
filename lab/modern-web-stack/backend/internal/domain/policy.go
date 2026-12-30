package domain

import (
	"slices"

	"github.com/google/uuid"
)

// Actor は、いま操作している人。認証（トークンの検証）を通ったあとに作る。
type Actor struct {
	UserID uuid.UUID
	// Admin は IdP のロール（粗い認可）。全プロジェクトを読めるが、書き換えはメンバーとしての役割に従う。
	Admin bool
}

// ProjectRole はプロジェクトの中での役割（細かい認可の元）。
type ProjectRole string

const (
	RoleOwner  ProjectRole = "owner"
	RoleEditor ProjectRole = "editor"
	RoleViewer ProjectRole = "viewer"
)

func ParseProjectRole(s string) (ProjectRole, error) {
	switch r := ProjectRole(s); r {
	case RoleOwner, RoleEditor, RoleViewer:
		return r, nil
	}
	return "", Invalid("invalid_role", "役割は owner・editor・viewer のどれかです")
}

// Permission はプロジェクトの中でできる操作。
type Permission string

const (
	PermProjectDelete Permission = "project:delete"
	PermMemberManage  Permission = "member:manage"
	PermTaskCreate    Permission = "task:create"
	PermTaskUpdate    Permission = "task:update"
	PermTaskDelete    Permission = "task:delete"
)

// rolePermissions が、役割ごとにできる操作の表。認可のルールはここだけに書く。
var rolePermissions = map[ProjectRole][]Permission{
	RoleOwner:  {PermProjectDelete, PermMemberManage, PermTaskCreate, PermTaskUpdate, PermTaskDelete},
	RoleEditor: {PermTaskCreate, PermTaskUpdate, PermTaskDelete},
	RoleViewer: {},
}

// Access は、ある人があるプロジェクトに対して持つ権限。
type Access struct {
	// Role はメンバーでなければ nil。
	Role  *ProjectRole
	Admin bool
}

// CanRead は、プロジェクトが見えるかどうか。見えないものは「無い」と同じに扱う（存在を漏らさない）。
func (a Access) CanRead() bool { return a.Role != nil || a.Admin }

// Can は、操作が許されるかどうか。管理者でも、メンバーでなければ書き換えはできない。
func (a Access) Can(p Permission) bool {
	if a.Role == nil {
		return false
	}
	return slices.Contains(rolePermissions[*a.Role], p)
}

// Permissions は、できる操作の一覧（画面の出し分け用）。
func (a Access) Permissions() []Permission {
	if a.Role == nil {
		return []Permission{}
	}
	return slices.Clone(rolePermissions[*a.Role])
}

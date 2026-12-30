package domain

import "testing"

func TestAccess(t *testing.T) {
	owner, editor, viewer := RoleOwner, RoleEditor, RoleViewer
	cases := []struct {
		name     string
		acc      Access
		read     bool
		allowed  []Permission
		rejected []Permission
	}{
		{"オーナーは何でもできる", Access{Role: &owner}, true,
			[]Permission{PermProjectDelete, PermMemberManage, PermTaskCreate, PermTaskUpdate, PermTaskDelete}, nil},
		{"編集者はタスクだけ", Access{Role: &editor}, true,
			[]Permission{PermTaskCreate, PermTaskUpdate, PermTaskDelete}, []Permission{PermMemberManage, PermProjectDelete}},
		{"閲覧者は読むだけ", Access{Role: &viewer}, true,
			nil, []Permission{PermTaskCreate, PermTaskUpdate, PermMemberManage}},
		{"メンバーでない管理者は読むだけ", Access{Admin: true}, true,
			nil, []Permission{PermTaskCreate, PermProjectDelete}},
		{"メンバーでない人は見えない", Access{}, false,
			nil, []Permission{PermTaskCreate}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := c.acc.CanRead(); got != c.read {
				t.Errorf("CanRead() = %v, want %v", got, c.read)
			}
			for _, p := range c.allowed {
				if !c.acc.Can(p) {
					t.Errorf("%s が許されていない", p)
				}
			}
			for _, p := range c.rejected {
				if c.acc.Can(p) {
					t.Errorf("%s が許されてしまう", p)
				}
			}
		})
	}
}

func TestTaskFieldsNormalize(t *testing.T) {
	f, err := TaskFields{Title: "  牛乳を買う  "}.Normalize()
	if err != nil {
		t.Fatal(err)
	}
	if f.Title != "牛乳を買う" || f.Status != StatusTodo {
		t.Errorf("got %+v", f)
	}
	for _, bad := range []TaskFields{
		{Title: "   "},
		{Title: string(make([]rune, MaxTaskTitle+1))},
		{Title: "a", Status: "archived"},
	} {
		if _, err := bad.Normalize(); err == nil {
			t.Errorf("%+v が通ってしまう", bad)
		}
	}
}

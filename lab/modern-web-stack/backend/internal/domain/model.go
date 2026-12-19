package domain

import (
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

// User は IdP のユーザーの写し。Subject（トークンの sub）で突き合わせる。
type User struct {
	ID          uuid.UUID
	Subject     string
	DisplayName string
	Email       string
}

type Project struct {
	ID        uuid.UUID
	Name      string
	CreatedAt time.Time
}

// ProjectView は、ある人から見たプロジェクト（自分の役割つき）。
type ProjectView struct {
	Project
	MyRole *ProjectRole
}

type Member struct {
	UserID      uuid.UUID
	DisplayName string
	Email       string
	Role        ProjectRole
}

type TaskStatus string

const (
	StatusTodo  TaskStatus = "todo"
	StatusDoing TaskStatus = "doing"
	StatusDone  TaskStatus = "done"
)

func ParseTaskStatus(s string) (TaskStatus, error) {
	switch st := TaskStatus(s); st {
	case StatusTodo, StatusDoing, StatusDone:
		return st, nil
	}
	return "", Invalid("invalid_status", "状態は todo・doing・done のどれかです")
}

type Task struct {
	ID          uuid.UUID
	ProjectID   uuid.UUID
	Title       string
	Description string
	Status      TaskStatus
	AssigneeID  *uuid.UUID
	DueDate     *time.Time
	Version     int
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

// TaskFields は、作るときと書き換えるときに人が入れる項目。
type TaskFields struct {
	Title       string
	Description string
	Status      TaskStatus
	AssigneeID  *uuid.UUID
	DueDate     *time.Time
}

const (
	MaxProjectName = 100
	MaxTaskTitle   = 200
	MaxTaskDesc    = 2000
)

// NormalizeProjectName は前後の空白を落とし、長さを確かめる。
func NormalizeProjectName(s string) (string, error) {
	name := strings.TrimSpace(s)
	if n := utf8.RuneCountInString(name); n == 0 || n > MaxProjectName {
		return "", Invalid("invalid_name", "プロジェクト名は 1〜100 文字です")
	}
	return name, nil
}

// Normalize はタスクの項目を整えて、ルールに合うか確かめる。
func (f TaskFields) Normalize() (TaskFields, error) {
	f.Title = strings.TrimSpace(f.Title)
	if n := utf8.RuneCountInString(f.Title); n == 0 || n > MaxTaskTitle {
		return f, Invalid("invalid_title", "タイトルは 1〜200 文字です")
	}
	if utf8.RuneCountInString(f.Description) > MaxTaskDesc {
		return f, Invalid("invalid_description", "説明は 2000 文字までです")
	}
	if f.Status == "" {
		f.Status = StatusTodo
	}
	if _, err := ParseTaskStatus(string(f.Status)); err != nil {
		return f, err
	}
	return f, nil
}

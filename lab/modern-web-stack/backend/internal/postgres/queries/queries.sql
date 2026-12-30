-- sqlc が、この SQL から型のついた Go の関数を作る（sqlcgen パッケージ）。
-- どのクエリも、プロジェクトの ID を条件に入れる（ほかのプロジェクトのデータを取り違えないため）。

-- name: GetUserBySubject :one
SELECT * FROM users WHERE subject = $1;

-- name: InsertUser :one
INSERT INTO users (subject, display_name, email)
VALUES ($1, $2, $3)
ON CONFLICT (subject) DO UPDATE SET subject = EXCLUDED.subject
RETURNING *;

-- name: UpdateUserProfile :one
UPDATE users
SET display_name = $2, email = $3, updated_at = now()
WHERE id = $1
RETURNING *;

-- name: FindUsersByEmail :many
SELECT * FROM users WHERE lower(email) = lower(sqlc.arg(email)::text) ORDER BY created_at LIMIT 2;

-- name: ListProjectsForUser :many
SELECT p.id, p.name, p.created_at, m.role
FROM projects p
JOIN project_members m ON m.project_id = p.id AND m.user_id = $1
ORDER BY p.created_at DESC;

-- name: ListAllProjects :many
SELECT p.id, p.name, p.created_at, m.role
FROM projects p
LEFT JOIN project_members m ON m.project_id = p.id AND m.user_id = $1
ORDER BY p.created_at DESC;

-- name: GetProjectWithRole :one
SELECT p.id, p.name, p.created_at, m.role
FROM projects p
LEFT JOIN project_members m ON m.project_id = p.id AND m.user_id = $2
WHERE p.id = $1;

-- name: LockProject :one
SELECT id FROM projects WHERE id = $1 FOR UPDATE;

-- name: InsertProject :one
INSERT INTO projects (name, created_by) VALUES ($1, $2) RETURNING *;

-- name: DeleteProject :execrows
DELETE FROM projects WHERE id = $1;

-- name: InsertMember :execrows
INSERT INTO project_members (project_id, user_id, role)
VALUES ($1, $2, $3)
ON CONFLICT (project_id, user_id) DO NOTHING;

-- name: ListMembers :many
SELECT m.user_id, m.role, u.display_name, u.email
FROM project_members m
JOIN users u ON u.id = m.user_id
WHERE m.project_id = $1
ORDER BY m.created_at;

-- name: GetMemberRole :one
SELECT role FROM project_members WHERE project_id = $1 AND user_id = $2;

-- name: CountOwners :one
SELECT count(*) FROM project_members WHERE project_id = $1 AND role = 'owner';

-- name: DeleteMember :execrows
DELETE FROM project_members WHERE project_id = $1 AND user_id = $2;

-- name: UnassignTasksOf :exec
UPDATE tasks
SET assignee_id = NULL, version = version + 1, updated_at = now()
WHERE project_id = $1 AND assignee_id = $2;

-- name: ListTasks :many
SELECT * FROM tasks WHERE project_id = $1 ORDER BY created_at;

-- name: GetTask :one
SELECT * FROM tasks WHERE project_id = $1 AND id = $2;

-- name: InsertTask :one
INSERT INTO tasks (project_id, title, description, assignee_id, due_date, created_by)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: UpdateTask :one
UPDATE tasks
SET title = $4, description = $5, status = $6, assignee_id = $7, due_date = $8,
    version = version + 1, updated_at = now()
WHERE project_id = $1 AND id = $2 AND version = $3
RETURNING *;

-- name: DeleteTask :execrows
DELETE FROM tasks WHERE project_id = $1 AND id = $2;

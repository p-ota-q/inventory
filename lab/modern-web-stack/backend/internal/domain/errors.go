// Package domain は業務のルール（値の検証・認可のポリシー）を持つ。
// データベースや HTTP には依存しない。
package domain

import (
	"errors"
	"fmt"
)

// Kind はエラーの種類。HTTP の層が、これを見てステータスコードを決める。
type Kind int

const (
	KindInvalid   Kind = iota + 1 // 入力が正しくない（400）
	KindForbidden                 // 見えるが、その操作の権限がない（403）
	KindNotFound                  // 無い、または見る権限がない（404）
	KindConflict                  // 今の状態と合わない（409）
)

// Error は業務のエラー。Code は機械で読むための短い名前、Message は人が読む説明。
type Error struct {
	Kind    Kind
	Code    string
	Message string
}

func (e *Error) Error() string { return fmt.Sprintf("%s: %s", e.Code, e.Message) }

func Invalid(code, msg string) error   { return &Error{Kind: KindInvalid, Code: code, Message: msg} }
func Forbidden(code, msg string) error { return &Error{Kind: KindForbidden, Code: code, Message: msg} }
func NotFound(code, msg string) error  { return &Error{Kind: KindNotFound, Code: code, Message: msg} }
func Conflict(code, msg string) error  { return &Error{Kind: KindConflict, Code: code, Message: msg} }

// ErrNoRows は、リポジトリが「該当する行が無い」ことを示すのに使う。
var ErrNoRows = errors.New("no rows")

// AsError は err が業務のエラーなら取り出す。
func AsError(err error) (*Error, bool) {
	var e *Error
	ok := errors.As(err, &e)
	return e, ok
}

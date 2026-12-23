package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"taskboard/backend/internal/domain"
)

// writeProblem は RFC 9457（Problem Details）の形でエラーを返す。
func writeProblem(w http.ResponseWriter, status int, code, detail string) {
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(Problem{
		Type:   "about:blank",
		Title:  http.StatusText(status),
		Status: status,
		Detail: &detail,
		Code:   &code,
	})
}

var statusOf = map[domain.Kind]int{
	domain.KindInvalid:   http.StatusBadRequest,
	domain.KindForbidden: http.StatusForbidden,
	domain.KindNotFound:  http.StatusNotFound,
	domain.KindConflict:  http.StatusConflict,
}

// errorHandlers は、ハンドラーが返したエラーを Problem Details にする。
// 業務のエラーは種類に応じたステータスに、それ以外は 500 にする（中身は外に出さず、ログに残す）。
func errorHandlers(log *slog.Logger) (onRequest, onResponse func(http.ResponseWriter, *http.Request, error)) {
	onRequest = func(w http.ResponseWriter, r *http.Request, err error) {
		writeProblem(w, http.StatusBadRequest, "bad_request", "リクエストの形が正しくありません")
	}
	onResponse = func(w http.ResponseWriter, r *http.Request, err error) {
		if e, ok := domain.AsError(err); ok {
			writeProblem(w, statusOf[e.Kind], e.Code, e.Message)
			return
		}
		var syntax *json.SyntaxError
		if errors.As(err, &syntax) {
			writeProblem(w, http.StatusBadRequest, "bad_request", "JSON が正しくありません")
			return
		}
		log.ErrorContext(r.Context(), "unhandled error", "error", err, "request_id", requestID(r.Context()))
		writeProblem(w, http.StatusInternalServerError, "internal", "内部エラー")
	}
	return onRequest, onResponse
}

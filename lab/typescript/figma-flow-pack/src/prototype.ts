// 書き出す HTML に入れるデータの形。
// Figma の API にも DOM にも依存しない（本体・画面・再生の部品のどれからも読む）。

export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point {
  width: number;
  height: number;
}

export type StepAction =
  | { type: 'navigate'; to: string }
  | { type: 'swap'; to: string }
  /** offset は、重ねる位置を手で決めたときの、押した場所の左上からのずれ */
  | { type: 'overlay'; to: string; offset?: Point }
  | { type: 'back' }
  | { type: 'close' };

/** 押せる場所。位置は画面の左上から */
export interface Hotspot extends Rect {
  label: string;
  actions: StepAction[];
}

export interface OverlaySettings {
  /** Figma の OverlayPositionType（CENTER・BOTTOM_CENTER・MANUAL など） */
  position: string;
  /** 後ろを覆う色（CSS の形）。覆わなければ null */
  background: string | null;
  closeOutside: boolean;
}

export interface Screen {
  id: string;
  name: string;
  width: number;
  height: number;
  hotspots: Hotspot[];
  /** 時間がたつと進む動き */
  timer: { seconds: number; actions: StepAction[] } | null;
  /** 重ねて開く画面として使われるときだけ入る */
  overlay: OverlaySettings | null;
}

export interface Prototype {
  /** 開始点。先頭が最初に出る画面 */
  starts: { name: string; screenId: string }[];
  screens: Screen[];
}

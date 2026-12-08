import { EventSourceType, OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';

/**
 * アプリが受け取る操作。R1 リング・テンプルと同じ 5 種類。
 * Watch 側（android/protocol の RemoteInput.wireName）と同じ文字列にする。
 */
export type RemoteInput = 'tap' | 'double_tap' | 'scroll_up' | 'scroll_down' | 'long_press';

export const REMOTE_INPUTS: readonly RemoteInput[] = ['tap', 'double_tap', 'scroll_up', 'scroll_down', 'long_press'];

/**
 * 操作の出どころ。
 * - ring / temple_r / temple_l: G2 から届き、出どころがわかるもの（タップ・ダブルタップ・長押し）
 * - g2: G2 から届いたが、出どころがわからないもの（スワイプは出どころが付かない）
 * - watch: Pixel Watch からブリッジ経由で
 * - phone: ブリッジ画面の「テスト入力」から
 */
export type InputSource = 'ring' | 'temple_r' | 'temple_l' | 'g2' | 'watch' | 'phone';

export interface ReceivedInput {
  input: RemoteInput;
  source: InputSource;
  /** 操作から受け取りまでのおおよその時間（Watch とスマホの時計のずれの分だけ誤差がある） */
  latencyMs?: number;
}

/** G2 から来たか（Watch・テスト入力ではないか） */
export function isFromGlasses(source: InputSource): boolean {
  return source !== 'watch' && source !== 'phone';
}

function sourceOf(raw: EventSourceType | undefined): InputSource {
  switch (raw) {
    case EventSourceType.TOUCH_EVENT_FROM_RING:
      return 'ring';
    case EventSourceType.TOUCH_EVENT_FROM_GLASSES_R:
      return 'temple_r';
    case EventSourceType.TOUCH_EVENT_FROM_GLASSES_L:
      return 'temple_l';
    default:
      return 'g2';
  }
}

/**
 * Even Hub のイベントを操作に変える。操作でないもの（前面に出た・IMU など）は null。
 *
 * 文字のコンテナ（isEventCapture: 1）では、届き方が次のように分かれる（Even Hub の Device APIs）。
 * - タップ・ダブルタップ・長押し: sysEvent（eventSource で出どころがわかる）
 * - スワイプ: textEvent の「上端 / 下端に着いた」イベント。中身が画面に収まっていれば、スワイプのたびに届く
 *
 * 値が 0（CLICK_EVENT）のときは eventType が省かれることがあるので、sysEvent があることを先に確かめる。
 */
export function inputFromHubEvent(event: EvenHubEvent): ReceivedInput | null {
  const text = event.textEvent;
  if (text) {
    switch (text.eventType) {
      case OsEventTypeList.SCROLL_TOP_EVENT:
        return { input: 'scroll_up', source: 'g2' };
      case OsEventTypeList.SCROLL_BOTTOM_EVENT:
        return { input: 'scroll_down', source: 'g2' };
      default:
        return null;
    }
  }

  const sys = event.sysEvent;
  if (!sys) return null;
  const source = sourceOf(sys.eventSource);
  switch (sys.eventType ?? OsEventTypeList.CLICK_EVENT) {
    case OsEventTypeList.CLICK_EVENT:
      return { input: 'tap', source };
    case OsEventTypeList.DOUBLE_CLICK_EVENT:
      return { input: 'double_tap', source };
    case OsEventTypeList.LONG_PRESS_EVENT:
      return { input: 'long_press', source };
    default:
      return null;
  }
}

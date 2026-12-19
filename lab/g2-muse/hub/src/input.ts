import { OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import type { Input } from './app.ts';

/**
 * Even Hub のイベントを操作に変える。操作でないもの（音・前面に出た など）は null。
 * lab/g2-watch-remote/hub/src/input.ts と同じ読み方（実機で確かめたもの）。
 *
 * - タップ・ダブルタップ・長押し: sysEvent（CLICK_EVENT は eventType が省かれることがある）
 * - スワイプ: 文字のコンテナの textEvent（上端・下端に着いた）
 */
export function inputFromHubEvent(event: EvenHubEvent): Input | null {
  const text = event.textEvent;
  if (text) {
    switch (text.eventType) {
      case OsEventTypeList.SCROLL_TOP_EVENT:
        return 'scroll_up';
      case OsEventTypeList.SCROLL_BOTTOM_EVENT:
        return 'scroll_down';
      default:
        return null;
    }
  }
  const sys = event.sysEvent;
  if (!sys) return null;
  switch (sys.eventType ?? OsEventTypeList.CLICK_EVENT) {
    case OsEventTypeList.CLICK_EVENT:
      return 'tap';
    case OsEventTypeList.DOUBLE_CLICK_EVENT:
      return 'double_tap';
    case OsEventTypeList.LONG_PRESS_EVENT:
      return 'long_press';
    default:
      return null;
  }
}

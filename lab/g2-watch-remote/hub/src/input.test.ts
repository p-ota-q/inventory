import { EventSourceType, OsEventTypeList, type EvenHubEvent } from '@evenrealities/even_hub_sdk';
import { describe, expect, it } from 'vitest';
import { inputFromHubEvent, isFromGlasses } from './input';

/** テスト用に、必要な項目だけのイベントを作る */
function hubEvent(fields: Record<string, unknown>): EvenHubEvent {
  return fields as unknown as EvenHubEvent;
}

describe('inputFromHubEvent', () => {
  it('R1 のタップ・ダブルタップ・長押しを、出どころ付きで読む', () => {
    const ring = EventSourceType.TOUCH_EVENT_FROM_RING;
    expect(inputFromHubEvent(hubEvent({ sysEvent: { eventType: OsEventTypeList.CLICK_EVENT, eventSource: ring } }))).toEqual({
      input: 'tap',
      source: 'ring',
    });
    expect(
      inputFromHubEvent(hubEvent({ sysEvent: { eventType: OsEventTypeList.DOUBLE_CLICK_EVENT, eventSource: ring } })),
    ).toEqual({ input: 'double_tap', source: 'ring' });
    expect(
      inputFromHubEvent(hubEvent({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_EVENT, eventSource: ring } })),
    ).toEqual({ input: 'long_press', source: 'ring' });
  });

  it('テンプルの左右を見分ける', () => {
    expect(
      inputFromHubEvent(
        hubEvent({ sysEvent: { eventType: OsEventTypeList.CLICK_EVENT, eventSource: EventSourceType.TOUCH_EVENT_FROM_GLASSES_L } }),
      )?.source,
    ).toBe('temple_l');
    expect(
      inputFromHubEvent(
        hubEvent({ sysEvent: { eventType: OsEventTypeList.CLICK_EVENT, eventSource: EventSourceType.TOUCH_EVENT_FROM_GLASSES_R } }),
      )?.source,
    ).toBe('temple_r');
  });

  it('eventType が省かれた sysEvent はタップとして読む（値 0 は省かれることがある）', () => {
    expect(inputFromHubEvent(hubEvent({ sysEvent: {} }))).toEqual({ input: 'tap', source: 'g2' });
  });

  it('スワイプは、文字のコンテナの「端に着いた」イベントで届く', () => {
    expect(inputFromHubEvent(hubEvent({ textEvent: { eventType: OsEventTypeList.SCROLL_TOP_EVENT } }))).toEqual({
      input: 'scroll_up',
      source: 'g2',
    });
    expect(inputFromHubEvent(hubEvent({ textEvent: { eventType: OsEventTypeList.SCROLL_BOTTOM_EVENT } }))).toEqual({
      input: 'scroll_down',
      source: 'g2',
    });
  });

  it('操作でないイベントは無視する', () => {
    expect(inputFromHubEvent(hubEvent({}))).toBeNull();
    expect(inputFromHubEvent(hubEvent({ sysEvent: { eventType: OsEventTypeList.FOREGROUND_ENTER_EVENT } }))).toBeNull();
    expect(inputFromHubEvent(hubEvent({ sysEvent: { eventType: OsEventTypeList.LONG_PRESS_RELEASE_EVENT } }))).toBeNull();
    expect(inputFromHubEvent(hubEvent({ textEvent: {} }))).toBeNull();
  });
});

describe('isFromGlasses', () => {
  it('Watch とテスト入力だけが G2 以外', () => {
    expect(isFromGlasses('ring')).toBe(true);
    expect(isFromGlasses('g2')).toBe(true);
    expect(isFromGlasses('watch')).toBe(false);
    expect(isFromGlasses('phone')).toBe(false);
  });
});

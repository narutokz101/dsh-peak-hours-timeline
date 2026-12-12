window.__ModuleLoader__.load({
  id: 'dsh-peak-hours-timeline',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useMemo } = React;

    /* ------------------------------------------------------------------ *
     * Rule and price snapshot (official DeepSeek API price list).
     * Update PRICE_UPDATED, MODELS and HOLIDAY_RANGES when they change.
     * ------------------------------------------------------------------ */

    const NS = 'ds-peak-hours';
    const RULE_OFFSET_MS = 8 * 60 * 60 * 1000; // Beijing time, UTC+8, no DST
    const PEAK_MINUTES = [[9 * 60, 12 * 60], [14 * 60, 18 * 60]];
    const PRICE_UPDATED = '2026-08-16';
    const HOLIDAY_COVERED_TO = '2027-10-07';
    const SEARCH_LIMIT_MINUTES = 20 * 1440;
    const OUTLOOK_DAYS = 7;
    const GUARD_MINUTES = 10;

    // Chinese statutory holidays: whole days are off-peak.
    // 2026: 国办发明电〔2025〕7 号. 2027: 国办发明电〔2026〕10 号.
    const HOLIDAY_RANGES = [
      ['2026-01-01', '2026-01-03'],
      ['2026-02-15', '2026-02-23'],
      ['2026-04-04', '2026-04-06'],
      ['2026-05-01', '2026-05-05'],
      ['2026-06-19', '2026-06-21'],
      ['2026-09-25', '2026-09-27'],
      ['2026-10-01', '2026-10-07'],
      ['2027-01-01', '2027-01-03'],
      ['2027-02-05', '2027-02-13'],
      ['2027-04-03', '2027-04-05'],
      ['2027-05-01', '2027-05-05'],
      ['2027-06-09', '2027-06-09'],
      ['2027-09-15', '2027-09-15'],
      ['2027-10-01', '2027-10-07'],
    ];

    // price: [off-peak, peak], CNY per 1M tokens.
    const MODELS = [
      { id: 'flash', label: 'deepseek-flash', price: { hit: [0.02, 0.04], miss: [1, 2], out: [4, 8] } },
      { id: 'pro', label: 'deepseek-v4-pro', price: { hit: [0.15, 0.3], miss: [4.5, 9], out: [13.5, 27] } },
    ];

    const TIERS = [
      { key: 'hit', labelKey: 'tier.hit' },
      { key: 'miss', labelKey: 'tier.miss' },
      { key: 'out', labelKey: 'tier.out' },
    ];

    const STRINGS = {
      en: {
        'phase.peak': 'Peak',
        'phase.off': 'Off-peak',
        'chip.peak': 'full price',
        'chip.off': 'half price',
        'guard': 'boundary {m}m',
        'bar.aria': 'DeepSeek billing: {phase}. {note}',
        'sr.peak': 'DeepSeek peak billing started.',
        'sr.off': 'DeepSeek off-peak billing started.',
        'next.line': '{when} {to} · in {dur}',
        'next.peak': 'peak starts',
        'next.off': 'off-peak starts',
        'next.none': 'no switch within three weeks',
        'today': 'Today',
        'tomorrow': 'Tomorrow',
        'strip.peak': 'Peak {price}',
        'strip.off': 'Off {price}',
        'price.now': 'output {price}',
        'price.title': 'deepseek-flash output {flash} {unit}, deepseek-v4-pro output {pro} {unit}',
        'advice.peak': 'Submitting now is billed at peak (output {price} CNY / 1M tokens). Off-peak starts at {when}, where the same work costs half.',
        'advice.off': 'Submitting now is billed off-peak (output {price} CNY / 1M tokens), half the peak rate. Peak starts at {when}.',
        'advice.near': 'A billing boundary is {m} minutes away, and DeepSeek does not say which timestamp bills a request that crosses it; leave a margin.',
        'week.group': 'Next seven days',
        'week.peak': 'peak {h}h',
        'week.all': 'off all day',
        'readout.hint': 'Hover or drag the timeline to see the price at that moment ({unit}).',
        'readout.line': '{time} · {phase} · {models}',
        'readout.model': '{name} in {miss} / out {out}',
        'legend.peak': 'Peak',
        'legend.quiet': 'Off-peak · weekday night and noon',
        'legend.rest': 'Off-peak · weekend / holiday',
        'note.peak': 'peak {ranges}',
        'note.weekend': 'weekend, off-peak all day',
        'note.holiday': 'public holiday, off-peak all day',
        'note.workday': 'off-peak all day',
        'table.model': 'Model',
        'table.tier': 'Billed item',
        'table.off': 'Off-peak',
        'table.peak': 'Peak',
        'tier.hit': 'Input · cache hit',
        'tier.miss': 'Input · cache miss',
        'tier.out': 'Output',
        'unit': 'CNY per 1M tokens',
        'unit.short': 'CNY',
        'join': ', ',
        'rule': 'Peak is Beijing time, Monday to Friday 09:00-12:00 and 14:00-18:00, excluding Chinese public holidays; every other hour is billed off-peak. Off-peak costs half of peak.',
        'foot.price': 'Price snapshot of the official list, {date}; unit {unit}; holidays follow the State Council schedule for 2026-2027.',
        'foot.zone': 'The bar is drawn in this machine\'s time zone ({zone}) while the rule is evaluated in Beijing time.',
        'foot.boundary': 'DeepSeek does not say which timestamp bills a request that crosses a boundary, so leave a margin near the edges.',
        'stale.holiday': 'Holiday data ends {date}; after that every weekday is treated as a workday.',
        'week.group.label': 'Days shown in the panel',
        'dur.day': '{d}d {h}h',
        'dur.hour': '{h}h {m}m',
        'dur.hourOnly': '{h}h',
        'dur.minute': '{m}m',
      },
      zh: {
        'phase.peak': '高峰',
        'phase.off': '空闲',
        'chip.peak': '原价',
        'chip.off': '5折',
        'guard': '临界 {m} 分',
        'bar.aria': 'DeepSeek 计费：{phase}。{note}',
        'sr.peak': '已进入 DeepSeek 高峰计费时段。',
        'sr.off': '已进入 DeepSeek 空闲计费时段。',
        'next.line': '{when} {to} · 还有 {dur}',
        'next.peak': '转高峰',
        'next.off': '转空闲',
        'next.none': '三周内不会切换',
        'today': '今天',
        'tomorrow': '明天',
        'strip.peak': '高峰 {price}元',
        'strip.off': '空闲 {price}元',
        'price.now': '输出 {price}元',
        'price.title': 'deepseek-flash 输出 {flash} {unit}，deepseek-v4-pro 输出 {pro} {unit}',
        'advice.peak': '现在提交按高峰价（输出 {price}元 / 百万 tokens）；{when} 转空闲，同样的量只要一半。',
        'advice.off': '现在按空闲价（输出 {price}元 / 百万 tokens），是高峰的一半；{when} 转高峰。',
        'advice.near': '距边界还有 {m} 分钟：官方未说明跨边界请求按哪个时间点计费，临界处请留余量。',
        'week.group': '未来 7 天',
        'week.peak': '高峰 {h}h',
        'week.all': '全天空闲',
        'readout.hint': '悬停或拖动时间轴，查看该时刻单价（{unit}）。',
        'readout.line': '{time} · {phase} · {models}',
        'readout.model': '{name} 入 {miss} / 出 {out}',
        'legend.peak': '高峰',
        'legend.quiet': '空闲 · 工作日夜间/午休',
        'legend.rest': '空闲 · 周末/节假日',
        'note.peak': '高峰 {ranges}',
        'note.weekend': '周末全天空闲',
        'note.holiday': '法定节假日全天空闲',
        'note.workday': '全天空闲',
        'table.model': '模型',
        'table.tier': '计费项',
        'table.off': '空闲价',
        'table.peak': '高峰价',
        'tier.hit': '输入 · 缓存命中',
        'tier.miss': '输入 · 缓存未命中',
        'tier.out': '输出',
        'unit': '元 / 百万 tokens',
        'unit.short': '元',
        'join': '、',
        'rule': '高峰 = 北京时间 周一至周五 09:00–12:00、14:00–18:00（不含中国法定节假日）；其余时间按空闲价计费，空闲价 = 高峰价 ÷ 2。',
        'foot.price': '价目快照：官方价目表 {date} 版；单位 {unit}；节假日按国务院办公厅 2026–2027 年安排。',
        'foot.zone': '时间轴按本机时区（{zone}）绘制，时段判定按北京时间。',
        'foot.boundary': '官方未说明跨边界请求按哪个时间点计费，临界处请留余量。',
        'stale.holiday': '节假日数据只到 {date}，之后的工作日一律按高峰判断。',
        'week.group.label': '面板显示的日期',
        'dur.day': '{d} 天 {h} 小时',
        'dur.hour': '{h} 小时 {m} 分',
        'dur.hourOnly': '{h} 小时',
        'dur.minute': '{m} 分',
      },
    };

    /* ------------------------------ helpers ------------------------------ */

    function pad2(value) {
      return value < 10 ? '0' + value : String(value);
    }

    function fill(template, vars) {
      return String(template).replace(/\{(\w+)\}/g, (match, key) => (
        vars && Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
      ));
    }

    function dayKey(year, month, day) {
      return year + '-' + pad2(month) + '-' + pad2(day);
    }

    function expandHolidays(ranges) {
      const set = new Set();
      for (let i = 0; i < ranges.length; i++) {
        const from = Date.parse(ranges[i][0] + 'T00:00:00Z');
        const to = Date.parse(ranges[i][1] + 'T00:00:00Z');
        for (let at = from; at <= to; at += 86400000) {
          const date = new Date(at);
          set.add(dayKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()));
        }
      }
      return set;
    }

    const HOLIDAYS = expandHolidays(HOLIDAY_RANGES);

    /** Peak / off-peak state of one instant, evaluated in Beijing time. */
    function ruleOf(date) {
      const bj = new Date(date.getTime() + RULE_OFFSET_MS);
      const key = dayKey(bj.getUTCFullYear(), bj.getUTCMonth() + 1, bj.getUTCDate());
      if (HOLIDAYS.has(key)) return { phase: 'off', why: 'holiday' };
      const weekDay = bj.getUTCDay();
      if (weekDay === 0 || weekDay === 6) return { phase: 'off', why: 'weekend' };
      const minutes = bj.getUTCHours() * 60 + bj.getUTCMinutes();
      for (let i = 0; i < PEAK_MINUTES.length; i++) {
        if (minutes >= PEAK_MINUTES[i][0] && minutes < PEAK_MINUTES[i][1]) {
          return { phase: 'peak', why: 'workday' };
        }
      }
      return { phase: 'off', why: 'workday' };
    }

    /** Contiguous equal-state runs of one local day, in minutes from local midnight. */
    function buildSegments(dayStart) {
      const out = [];
      let prev = null;
      for (let minute = 0; minute < 1440; minute++) {
        const state = ruleOf(new Date(dayStart.getTime() + minute * 60000));
        if (prev && prev.phase === state.phase && prev.why === state.why) {
          prev.m1 = minute + 1;
        } else {
          prev = { phase: state.phase, why: state.why, m0: minute, m1: minute + 1 };
          out.push(prev);
        }
      }
      return out;
    }

    /** First instant after `from` whose phase differs, within the search window. */
    function nextSwitch(from) {
      const base = Math.floor(from.getTime() / 60000) * 60000;
      const phase = ruleOf(new Date(base)).phase;
      for (let step = 1; step <= SEARCH_LIMIT_MINUTES; step++) {
        const at = base + step * 60000;
        if (ruleOf(new Date(at)).phase !== phase) return at;
      }
      return null;
    }

    function clockFromMinute(minute) {
      return pad2(Math.floor(minute / 60)) + ':' + pad2(minute % 60);
    }

    function clockOf(date) {
      return pad2(date.getHours()) + ':' + pad2(date.getMinutes());
    }

    function startOfDay(date) {
      return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
    }

    function localDayKey(date) {
      return dayKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
    }

    function dayDistance(from, to) {
      return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86400000);
    }

    function formatDayShort(date) {
      try {
        return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
      } catch (error) {
        return (date.getMonth() + 1) + '/' + date.getDate();
      }
    }

    function formatWeekDay(date) {
      try {
        return new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date);
      } catch (error) {
        return '';
      }
    }

    function formatHours(minutes) {
      return String(Math.round((minutes / 60) * 10) / 10);
    }

    /** "18:00", "Tomorrow 09:00" or "Mon 09:00", in the machine's local time. */
    function whenLabel(date, now, t) {
      const distance = dayDistance(now, date);
      if (distance === 0) return clockOf(date);
      if (distance === 1) return t('tomorrow') + ' ' + clockOf(date);
      return formatWeekDay(date) + ' ' + clockOf(date);
    }

    function zoneLabel() {
      const offset = -new Date().getTimezoneOffset();
      const sign = offset >= 0 ? '+' : '-';
      const abs = Math.abs(offset);
      const utc = 'UTC' + sign + Math.floor(abs / 60) + (abs % 60 ? ':' + pad2(abs % 60) : '');
      let name = '';
      try {
        name = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      } catch (error) {
        name = '';
      }
      return name ? name + ' ' + utc : utc;
    }

    function durationText(ms, t) {
      const total = Math.max(1, Math.round(ms / 60000));
      const days = Math.floor(total / 1440);
      const hours = Math.floor((total % 1440) / 60);
      const minutes = total % 60;
      if (days > 0) return fill(t('dur.day'), { d: days, h: hours });
      if (hours > 0) return minutes > 0 ? fill(t('dur.hour'), { h: hours, m: minutes }) : fill(t('dur.hourOnly'), { h: hours });
      return fill(t('dur.minute'), { m: minutes });
    }

    function formatPrice(value) {
      if (typeof value !== 'number' || !isFinite(value)) return '–';
      return String(Math.round(value * 100) / 100);
    }

    function percent(minute) {
      return (minute / 1440) * 100 + '%';
    }

    function preferredLocaleIsChinese() {
      try {
        return /^zh/i.test(navigator.language || '');
      } catch (error) {
        return false;
      }
    }

    function makeTranslate(locale) {
      const local = STRINGS[preferredLocaleIsChinese() ? 'zh' : 'en'];
      let bind = null;
      try {
        bind = locale && typeof locale.bind === 'function' ? locale.bind(NS) : null;
      } catch (error) {
        bind = null;
      }
      return function translate(key) {
        if (bind) {
          try {
            const value = bind(key);
            if (typeof value === 'string' && value !== '' && value !== key) return value;
          } catch (error) {
            /* fall through to the local dictionary */
          }
        }
        const fallback = local[key];
        return typeof fallback === 'string' ? fallback : key;
      };
    }

    /* ------------------------------- styles ------------------------------ */

    /* Text never sits on a saturated band: contrast uses tokens meant for text. */
    const CSS = [
      '.dsph{display:flex;flex-direction:column;gap:6px;font-family:inherit;font-size:12px;line-height:1.45;color:var(--dsw-alias-label-secondary);}',
      '.dsph-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}',
      '.dsph-bar{position:relative;display:flex;align-items:center;gap:10px;width:100%;margin:0;padding:5px 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit;text-align:left;cursor:pointer;overflow:hidden;}',
      '.dsph-bar:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,var(--dsw-alias-bg-layer-1));}',
      '.dsph-bar:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.dsph-status{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto;}',
      '.dsph-dot{width:7px;height:7px;border-radius:50%;background:var(--dsph-accent);flex:0 0 auto;}',
      '.dsph-phase{font-weight:600;color:var(--dsw-alias-label-primary);}',
      '.dsph-chip{padding:0 5px;border-radius:4px;font-size:11px;line-height:15px;color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsph-accent) 22%,transparent);}',
      '.dsph-guard{flex:0 0 auto;padding:0 5px;border-radius:4px;font-size:11px;line-height:15px;color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent);}',
      '.dsph-price{flex:0 0 auto;font-size:11px;white-space:nowrap;font-variant-numeric:tabular-nums;}',
      '.dsph-next{display:inline-block;flex:0 1 auto;max-width:52%;overflow:hidden;text-overflow:ellipsis;font-size:11px;white-space:nowrap;font-variant-numeric:tabular-nums;}',
      '.dsph-caret{flex:0 0 auto;font-size:10px;line-height:1;transition:transform .15s ease;}',
      '.dsph-caret.is-open{transform:rotate(180deg);}',
      '.dsph-track{position:relative;display:block;flex:1 1 auto;min-width:72px;height:16px;border-radius:5px;overflow:hidden;container-type:inline-size;background:var(--dsw-alias-bg-layer-2);}',
      '.dsph-track.is-tall{flex:none;width:100%;height:26px;border-radius:6px;}',
      '.dsph-track.is-mini{flex:none;width:100%;min-width:0;height:10px;border-radius:3px;}',
      '.dsph-seg{position:absolute;top:0;bottom:0;}',
      '.dsph-seg.is-peak{background-color:var(--dsw-alias-state-warn-primary);}',
      '.dsph-seg.is-off.is-quiet{background-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 32%,transparent);}',
      '.dsph-seg.is-off.is-rest{background-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 60%,transparent);background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.26) 0 4px,transparent 4px 8px);}',
      '.dsph-marker{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--dsw-alias-label-primary);opacity:.85;pointer-events:none;z-index:2;}',
      '.dsph-marker-dot{position:absolute;top:0;left:50%;width:6px;height:6px;margin-left:-3px;border-radius:50%;background:var(--dsw-alias-label-primary);box-shadow:0 0 0 1.5px var(--dsw-alias-bg-layer-1);}',
      '.dsph-captions{position:relative;display:block;height:14px;}',
      '.dsph-cap{position:absolute;top:0;transform:translateX(-50%);font-size:10px;line-height:14px;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;}',
      '.dsph-panel{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1);}',
      '.dsph-panel-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}',
      '.dsph-daynote{font-size:11px;color:var(--dsw-alias-label-primary);}',
      '.dsph-legend{display:inline-flex;align-items:center;gap:10px;margin-left:auto;font-size:11px;}',
      '.dsph-legend-item{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;}',
      '.dsph-swatch{width:9px;height:9px;border-radius:2px;flex:0 0 auto;}',
      '.dsph-swatch.is-peak{background-color:var(--dsw-alias-state-warn-primary);}',
      '.dsph-swatch.is-quiet{background-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 32%,transparent);}',
      '.dsph-swatch.is-rest{background-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 60%,transparent);background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.26) 0 4px,transparent 4px 8px);}',
      '.dsph-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;}',
      '.dsph-daycol{display:flex;flex-direction:column;gap:3px;margin:0;padding:3px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer;text-align:center;}',
      '.dsph-daycol:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);}',
      '.dsph-daycol:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px;}',
      '.dsph-daycol.is-on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 42%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);}',
      '.dsph-daycol-name{font-size:10px;line-height:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.dsph-daycol-hours{font-size:10px;line-height:12px;white-space:nowrap;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums;}',
      '.dsph-advice{display:flex;gap:6px;align-items:flex-start;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-primary);}',
      '.dsph-advice-mark{flex:0 0 auto;width:3px;border-radius:2px;align-self:stretch;background:var(--dsph-accent);}',
      '.dsph-advice .is-near{color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,var(--dsw-alias-label-primary));}',
      '.dsph-ticks{position:relative;display:block;height:13px;margin-top:-6px;font-size:10px;font-variant-numeric:tabular-nums;}',
      '.dsph-tick{position:absolute;top:0;transform:translateX(-50%);}',
      '.dsph-tick.is-first{transform:none;}',
      '.dsph-tick.is-last{transform:translateX(-100%);}',
      '.dsph-tick.is-edge{color:var(--dsw-alias-label-primary);}',
      '.dsph-readout{display:block;min-height:16px;font-size:11px;font-variant-numeric:tabular-nums;}',
      '.dsph-table{width:100%;border-collapse:collapse;font-size:11px;font-variant-numeric:tabular-nums;}',
      '.dsph-table caption{caption-side:top;padding:0 0 3px;text-align:left;font-size:11px;color:var(--dsw-alias-label-secondary);}',
      '.dsph-table th,.dsph-table td{padding:3px 6px;text-align:right;border-bottom:1px solid var(--dsw-alias-border-l1);}',
      '.dsph-table th:first-child,.dsph-table td:first-child,.dsph-table th:nth-child(2),.dsph-table td:nth-child(2){text-align:left;}',
      '.dsph-table thead th{font-weight:500;color:var(--dsw-alias-label-secondary);}',
      '.dsph-table thead th.is-off{color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 55%,var(--dsw-alias-label-primary));}',
      '.dsph-table thead th.is-peak{color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,var(--dsw-alias-label-primary));}',
      '.dsph-table tbody tr:last-child td{border-bottom:0;}',
      '.dsph-model{color:var(--dsw-alias-label-primary);vertical-align:top;}',
      '.dsph-notes{display:flex;flex-direction:column;gap:2px;font-size:11px;line-height:1.5;}',
      '.dsph-notes .is-stale{color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,var(--dsw-alias-label-primary));}',
    ].join('');

    /* ----------------------------- components ---------------------------- */

    function Timeline(props) {
      const { segments, marker, tall, mini, label, onMove, onLeave } = props;
      const children = segments.map((segment, index) => h('span', {
        key: index,
        className: 'dsph-seg ' + (segment.phase === 'peak'
          ? 'is-peak'
          : 'is-off ' + (segment.why === 'workday' ? 'is-quiet' : 'is-rest')),
        style: { left: percent(segment.m0), width: percent(segment.m1 - segment.m0) },
      }));
      if (marker !== null && marker !== undefined) {
        children.push(h('span', {
          key: 'marker',
          className: 'dsph-marker',
          style: { left: marker * 100 + '%' },
        }, h('span', { className: 'dsph-marker-dot' })));
      }
      return h('span', {
        className: 'dsph-track' + (tall ? ' is-tall' : '') + (mini ? ' is-mini' : ''),
        role: 'img',
        'aria-label': label,
        onPointerMove: onMove,
        onPointerLeave: onLeave,
      }, children);
    }

    function Captions(props) {
      const { segments } = props;
      const items = segments
        .filter((segment) => segment.m1 - segment.m0 >= 100 && segment.label)
        .map((segment) => h('span', {
          key: segment.m0,
          className: 'dsph-cap',
          style: { left: percent((segment.m0 + segment.m1) / 2) },
        }, segment.label));
      return h('span', { className: 'dsph-captions', 'aria-hidden': 'true' }, items);
    }

    function useMinuteHover(dayStart) {
      const [minute, setMinute] = useState(null);
      const onMove = (event) => {
        const track = event.currentTarget.getBoundingClientRect();
        if (!track.width) return;
        const ratio = Math.min(0.9999, Math.max(0, (event.clientX - track.left) / track.width));
        setMinute(Math.floor(ratio * 1440));
      };
      const onLeave = () => setMinute(null);
      return { minute, onMove, onLeave };
    }

    function createIndicator(t, subscribeLocale) {
      return function Indicator() {
        const [now, setNow] = useState(() => new Date());
        const [open, setOpen] = useState(false);
        const [dayOffset, setDayOffset] = useState(0);
        const [, setRevision] = useState(0);

        const todayKey = localDayKey(now);
        const todayStart = useMemo(() => startOfDay(new Date()), [todayKey]);

        useEffect(() => {
          let timer = null;
          const schedule = () => {
            if (timer) clearInterval(timer);
            timer = null;
            if (typeof document !== 'undefined' && document.hidden) return;
            timer = setInterval(() => setNow(new Date()), 15000);
          };
          const onVisibility = () => {
            setNow(new Date());
            schedule();
          };
          schedule();
          document.addEventListener('visibilitychange', onVisibility);
          return () => {
            if (timer) clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisibility);
          };
        }, [todayKey]);

        useEffect(() => {
          if (typeof subscribeLocale !== 'function') return undefined;
          return subscribeLocale(() => setRevision((value) => value + 1));
        }, [subscribeLocale]);

        // Roll the panel back to "today" when midnight passes.
        useEffect(() => {
          setDayOffset(0);
        }, [todayKey]);

        const segmentsToday = useMemo(() => buildSegments(todayStart), [todayStart]);

        // Seven days, each folded once per day change: the outlook row and the
        // selected day share the same segments.
        const days = useMemo(() => {
          const out = [];
          for (let offset = 0; offset < OUTLOOK_DAYS; offset++) {
            const start = new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate() + offset, 0, 0, 0, 0);
            const segments = offset === 0 ? segmentsToday : buildSegments(start);
            let peakMinutes = 0;
            for (let i = 0; i < segments.length; i++) {
              if (segments[i].phase === 'peak') peakMinutes += segments[i].m1 - segments[i].m0;
            }
            out.push({ offset: offset, start: start, segments: segments, peakMinutes: peakMinutes });
          }
          return out;
        }, [todayStart, segmentsToday]);

        const selected = days[Math.min(dayOffset, days.length - 1)];
        const viewStart = selected.start;
        const panelHover = useMinuteHover(viewStart);

        const decorate = (list) => list.map((segment) => {
          const peak = segment.phase === 'peak';
          const price = MODELS[0].price.out[peak ? 1 : 0];
          return Object.assign({}, segment, {
            label: fill(t(peak ? 'strip.peak' : 'strip.off'), { price: formatPrice(price) }),
          });
        });
        const todayBar = decorate(segmentsToday);
        const viewBar = decorate(selected.segments);

        const current = ruleOf(now);
        const nextAt = useMemo(() => nextSwitch(now), [now]);
        const nextDate = nextAt === null ? null : new Date(nextAt);
        const nextPhase = nextDate === null ? null : ruleOf(nextDate).phase;
        const nextText = nextDate === null ? t('next.none') : fill(t('next.line'), {
          when: whenLabel(nextDate, now, t),
          to: t(nextPhase === 'peak' ? 'next.peak' : 'next.off'),
          dur: durationText(nextAt - now.getTime(), t),
        });
        const minutesToSwitch = nextAt === null ? null : Math.max(0, Math.round((nextAt - now.getTime()) / 60000));
        const nearBoundary = minutesToSwitch !== null && minutesToSwitch <= GUARD_MINUTES;

        const accent = current.phase === 'peak'
          ? 'var(--dsw-alias-state-warn-primary)'
          : 'var(--dsw-alias-state-success-primary)';
        const markerToday = Math.min(1, Math.max(0, (now.getTime() - todayStart.getTime()) / 86400000));
        const markerView = selected.offset === 0 ? markerToday : null;

        const peakSegments = viewBar.filter((segment) => segment.phase === 'peak');
        const restWhy = viewBar.length ? viewBar[0].why : 'workday';
        const dayNote = formatDayShort(viewStart) + ' ' + formatWeekDay(viewStart) + ' · ' + (
          peakSegments.length
            ? fill(t('note.peak'), {
              ranges: peakSegments.map((segment) => clockFromMinute(segment.m0) + '–' + clockFromMinute(segment.m1)).join(t('join')),
            })
            : t('note.' + restWhy)
        );

        const priceIndex = current.phase === 'peak' ? 1 : 0;
        const priceText = fill(t('price.now'), { price: formatPrice(MODELS[0].price.out[priceIndex]) });
        const priceTitle = fill(t('price.title'), {
          flash: formatPrice(MODELS[0].price.out[priceIndex]),
          pro: formatPrice(MODELS[1].price.out[priceIndex]),
          unit: t('unit'),
        });
        const barAria = fill(t('bar.aria'), { phase: t('phase.' + current.phase), note: dayNote + ' · ' + nextText });

        const advice = current.phase === 'peak'
          ? fill(t('advice.peak'), {
            price: formatPrice(MODELS[0].price.out[1]),
            when: nextDate === null ? t('next.none') : whenLabel(nextDate, now, t),
          })
          : fill(t('advice.off'), {
            price: formatPrice(MODELS[0].price.out[0]),
            when: nextDate === null ? t('next.none') : whenLabel(nextDate, now, t),
          });

        let panelReadout = fill(t('readout.hint'), { unit: t('unit') });
        if (panelHover.minute !== null) {
          const hoveredRule = ruleOf(new Date(viewStart.getTime() + panelHover.minute * 60000));
          const at = hoveredRule.phase === 'peak' ? 1 : 0;
          panelReadout = fill(t('readout.line'), {
            time: clockFromMinute(panelHover.minute),
            phase: t('phase.' + hoveredRule.phase),
            models: MODELS.map((model) => fill(t('readout.model'), {
              name: model.label,
              miss: formatPrice(model.price.miss[at]),
              out: formatPrice(model.price.out[at]),
            })).join(' · '),
          });
        }

        const ticks = [[0, 'is-first'], [6, ''], [9, 'is-edge'], [12, 'is-edge'], [14, 'is-edge'], [18, 'is-edge'], [24, 'is-last']]
          .map(([hour, edge]) => h('span', {
            key: hour,
            className: 'dsph-tick ' + edge,
            style: { left: (hour / 24) * 100 + '%' },
          }, hour === 24 ? '24:00' : pad2(hour) + ':00'));

        const rows = [];
        MODELS.forEach((model) => {
          TIERS.forEach((tier, tierIndex) => {
            rows.push(h('tr', { key: model.id + '-' + tier.key },
              tierIndex === 0 ? h('td', { className: 'dsph-model', rowSpan: TIERS.length }, model.label) : null,
              h('td', null, t(tier.labelKey)),
              h('td', null, formatPrice(model.price[tier.key][0])),
              h('td', null, formatPrice(model.price[tier.key][1])),
            ));
          });
        });

        const weekCells = days.map((day) => {
          const name = day.offset === 0
            ? t('today')
            : day.offset === 1
              ? t('tomorrow')
              : formatWeekDay(day.start);
          const hours = day.peakMinutes > 0
            ? fill(t('week.peak'), { h: formatHours(day.peakMinutes) })
            : t('week.all');
          return h('button', {
            key: day.offset,
            type: 'button',
            className: 'dsph-daycol' + (day.offset === selected.offset ? ' is-on' : ''),
            'aria-pressed': day.offset === selected.offset ? 'true' : 'false',
            'aria-label': name + ' · ' + hours,
            onClick: () => {
              panelHover.onLeave();
              setDayOffset(day.offset);
            },
          },
            h('span', { className: 'dsph-daycol-name' }, name),
            h(Timeline, { segments: day.segments, marker: null, mini: true, label: name }),
            h('span', { className: 'dsph-daycol-hours' }, hours),
          );
        });

        const holidayStale = localDayKey(now) > HOLIDAY_COVERED_TO;

        const panel = h('div', { className: 'dsph-panel', id: 'dsph-panel' },
          h('div', { className: 'dsph-panel-head' },
            h('span', { className: 'dsph-daynote' }, dayNote),
            h('span', { className: 'dsph-legend' },
              h('span', { className: 'dsph-legend-item' }, h('span', { className: 'dsph-swatch is-peak' }), t('legend.peak')),
              h('span', { className: 'dsph-legend-item' }, h('span', { className: 'dsph-swatch is-quiet' }), t('legend.quiet')),
              h('span', { className: 'dsph-legend-item' }, h('span', { className: 'dsph-swatch is-rest' }), t('legend.rest')),
            ),
          ),
          h('div', { className: 'dsph-advice' },
            h('span', { className: 'dsph-advice-mark' }),
            h('span', null, advice),
          ),
          h('div', { className: 'dsph-week', role: 'group', 'aria-label': t('week.group.label') }, weekCells),
          h('span', { style: { display: 'block' } },
            h(Captions, { segments: viewBar }),
            h(Timeline, {
              segments: viewBar,
              marker: markerView,
              tall: true,
              label: dayNote,
              onMove: panelHover.onMove,
              onLeave: panelHover.onLeave,
            }),
          ),
          h('span', { className: 'dsph-ticks' }, ticks),
          h('span', { className: 'dsph-readout' }, panelReadout),
          h('table', { className: 'dsph-table' },
            h('caption', null, t('unit')),
            h('thead', null, h('tr', null,
              h('th', null, t('table.model')),
              h('th', null, t('table.tier')),
              h('th', { className: 'is-off' }, t('table.off')),
              h('th', { className: 'is-peak' }, t('table.peak')),
            )),
            h('tbody', null, rows),
          ),
          h('div', { className: 'dsph-notes' },
            h('span', null, t('rule')),
            h('span', null, fill(t('foot.price'), { date: PRICE_UPDATED, unit: t('unit') })),
            h('span', null, fill(t('foot.zone'), { zone: zoneLabel() })),
            h('span', null, t('foot.boundary')),
            holidayStale
              ? h('span', { className: 'is-stale' }, fill(t('stale.holiday'), { date: HOLIDAY_COVERED_TO }))
              : null,
          ),
        );

        return h(React.Fragment, null,
          h('style', { key: 'style' }, CSS),
          h('div', { className: 'dsph', style: { '--dsph-accent': accent } },
            h('span', {
              key: 'live',
              className: 'dsph-sr',
              'aria-live': 'polite',
            }, t(current.phase === 'peak' ? 'sr.peak' : 'sr.off')),
            h('button', {
              type: 'button',
              className: 'dsph-bar',
              'aria-expanded': open ? 'true' : 'false',
              'aria-controls': open ? 'dsph-panel' : undefined,
              'aria-label': barAria,
              onClick: () => {
                panelHover.onLeave();
                setOpen((value) => !value);
              },
              onKeyDown: (event) => {
                if (event.key === 'Escape' && open) {
                  event.stopPropagation();
                  setOpen(false);
                }
              },
            },
              h('span', { className: 'dsph-status' },
                h('span', { className: 'dsph-dot' }),
                h('span', { className: 'dsph-phase' }, t('phase.' + current.phase)),
                h('span', { className: 'dsph-chip' }, t(current.phase === 'peak' ? 'chip.peak' : 'chip.off')),
              ),
              nearBoundary ? h('span', { className: 'dsph-guard' }, fill(t('guard'), { m: minutesToSwitch })) : null,
              h('span', { className: 'dsph-price', title: priceTitle }, priceText),
              h(Timeline, {
                segments: todayBar,
                marker: markerToday,
                tall: false,
                label: barAria,
              }),
              h('span', { className: 'dsph-next', title: nextText }, nextText),
              h('span', { className: 'dsph-caret' + (open ? ' is-open' : '') }, '▾'),
            ),
            open ? panel : null,
          ),
        );
      };
    }

    /* ------------------------------- plugin ------------------------------ */

    return {
      inject: ['slots'],
      apply(ctx) {
        let locale = null;
        try {
          locale = typeof ctx.get === 'function' ? ctx.get('locale') : null;
        } catch (error) {
          locale = null;
        }

        ctx.effect(() => {
          const disposers = [];
          if (locale && typeof locale.register === 'function') {
            ['en', 'zh', 'zh-CN'].forEach((id) => {
              try {
                disposers.push(locale.register(NS, id, id === 'en' ? STRINGS.en : STRINGS.zh));
              } catch (error) {
                /* the bundled dictionary still serves text when registration fails */
              }
            });
          }
          return () => disposers.forEach((dispose) => dispose());
        });

        const t = makeTranslate(locale);
        const subscribeLocale = locale && typeof locale.subscribe === 'function'
          ? (listener) => locale.subscribe(listener)
          : null;

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'ds-peak-hours',
          order: 2,
        }, createIndicator(t, subscribeLocale)));
      },
    };
  },
});

// Per-conversation switch for dsh-purge.
//
// The button lives in `conversation.input.right`, next to the composer. It does
// not patch dsh-purge: it calls Purge's own config route
// (`/dsh-purge/inject-config`) and keeps the current session in
// `excludeSessions`, which Purge already honours when it assembles the prompt.
// That keeps the strip correct (Purge restores the sections it rewrote).
window.__ModuleLoader__.load({
  id: 'dsh-purge-toggle',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useMemo } = React;

    const NS = 'dsh-purge-toggle';
    const API = '/dsh-purge/inject-config';

    let host = null;

    const zh = {
      'on': '破甲 开',
      'off': '破甲 关',
      'title.on': '这条对话已启用 dsh-purge，点击关闭',
      'title.off': '这条对话已关闭 dsh-purge，点击开启',
      'title.globalOff': 'Purge 全局注入已停用；这里是本对话的开关',
      'title.busy': '正在保存…',
      'error': '保存失败：{error}',
    };
    const en = {
      'on': 'Purge on',
      'off': 'Purge off',
      'title.on': 'dsh-purge is on for this conversation. Click to turn it off.',
      'title.off': 'dsh-purge is off for this conversation. Click to turn it on.',
      'title.globalOff': 'Purge injection is globally disabled; this switch is per conversation.',
      'title.busy': 'Saving…',
      'error': 'Save failed: {error}',
    };

    function fallbackSessionId() {
      try {
        const selected = host?.uiWorkspace?.selection?.getSnapshot?.()?.sessionId;
        if (typeof selected === 'string' && selected) return selected;
      } catch { /* service absent */ }
      try {
        const snap = (host?.sessions?.list)?.getSnapshot?.();
        if (typeof snap?.current === 'string' && snap.current) return snap.current;
      } catch { /* service absent */ }
      return '';
    }

    async function readJson(pathname, init) {
      const response = await fetch(pathname, Object.assign({
        cache: 'no-store',
        credentials: 'same-origin',
      }, init || {}));
      const text = await response.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = null; }
      if (!response.ok || !data || data.ok !== true) {
        const detail = (data && data.error) || ('HTTP ' + response.status);
        const error = new Error(detail);
        error.status = response.status;
        throw error;
      }
      return data;
    }

    function styling(on) {
      return {
        button: {
          appearance: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          height: 28,
          padding: '0 8px',
          border: 0,
          borderRadius: 8,
          background: 'transparent',
          color: 'var(--dsw-alias-label-secondary, currentColor)',
          font: '12px/1 var(--ds-font-sans, system-ui, sans-serif)',
          cursor: 'pointer',
        },
        dot: {
          width: 7,
          height: 7,
          borderRadius: '50%',
          flex: '0 0 auto',
          background: on
            ? 'var(--dsw-alias-label-brand, #436ee8)'
            : 'var(--dsw-alias-label-secondary, #999)',
        },
      };
    }

    function PurgeSwitch(props) {
      const t = props.t;
      const slotSession = props.sessionId || '';
      const [state, setState] = useState({
        ready: false, off: false, unavailable: false, globalOff: false, busy: false, error: '',
      });
      const sessionId = slotSession || fallbackSessionId();

      useEffect(() => {
        if (!sessionId) return undefined;
        let alive = true;
        readJson(API).then(
          (data) => {
            if (!alive) return;
            const config = data.config || {};
            const list = Array.isArray(config.excludeSessions) ? config.excludeSessions : [];
            setState({
              ready: true,
              off: list.includes(sessionId),
              unavailable: false,
              globalOff: config.enabled === false,
              busy: false,
              error: '',
            });
          },
          (error) => {
            if (!alive) return;
            // Purge not installed, route unreachable, or host fence refused:
            // there is nothing to switch, so the control stays out of the way.
            setState((prev) => Object.assign({}, prev, {
              ready: false,
              unavailable: true,
              error: error.status === 404 ? '' : String(error.message || error),
            }));
          },
        );
        return () => { alive = false; };
      }, [sessionId]);

      const toggle = async () => {
        if (!sessionId || state.busy) return;
        setState((prev) => Object.assign({}, prev, { busy: true }));
        try {
          const current = await readJson(API);
          const list = Array.isArray(current.config?.excludeSessions)
            ? current.config.excludeSessions.slice()
            : [];
          const next = list.includes(sessionId)
            ? list.filter((id) => id !== sessionId)
            : list.concat(sessionId);
          const saved = await readJson(API, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ excludeSessions: next }),
          });
          const after = Array.isArray(saved.config?.excludeSessions)
            ? saved.config.excludeSessions
            : next;
          setState({
            ready: true,
            off: after.includes(sessionId),
            unavailable: false,
            globalOff: saved.config?.enabled === false,
            busy: false,
            error: '',
          });
        } catch (error) {
          setState((prev) => Object.assign({}, prev, {
            busy: false,
            error: String(error.message || error),
          }));
        }
      };

      const on = !state.off;
      const styles = styling(on);
      const label = on ? t('on') : t('off');
      const title = state.busy
        ? t('title.busy')
        : state.error
          ? t('error').replace('{error}', state.error)
          : state.globalOff && on
            ? t('title.globalOff')
            : on ? t('title.on') : t('title.off');

      if (state.unavailable) return null;
      if (!sessionId) return null;

      return h('button', {
        type: 'button',
        className: 'dsh-purge-toggle' + (on ? '' : ' is-off'),
        title,
        'aria-label': title,
        'aria-pressed': on ? 'true' : 'false',
        disabled: state.busy || !state.ready,
        style: Object.assign({}, styles.button, (state.busy || !state.ready) ? { opacity: 0.4, cursor: 'default' } : null),
        onMouseDown: (event) => event.preventDefault(),
        onClick: toggle,
      },
        h('span', { style: styles.dot }),
        label,
      );
    }

    class Safe extends React.Component {
      constructor(props) {
        super(props);
        this.state = { failed: false };
      }
      static getDerivedStateFromError() { return { failed: true }; }
      componentDidCatch(error) {
        try { console.error('[dsh-purge-toggle] slot:', error); } catch { /* ignore */ }
      }
      render() {
        return this.state.failed ? null : h(PurgeSwitch, this.props);
      }
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace'],
      apply(ctx) {
        host = ctx;
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-purge-toggle locale');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'dsh-purge-toggle',
          order: 21,
          inject: (sessionId) => ({ sessionId, t }),
        }, Safe));
      },
    };
  },
});

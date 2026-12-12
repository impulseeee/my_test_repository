import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ChevronDown, ArrowUp } from 'lucide-react';
import { Header, Hero, CategoryBar, Toolbar, ProductCard, Empty } from './Explore.jsx';
import { Detail, Filter, Confirm } from './Dialogs.jsx';
import { countFilters, emptyFilters, selectRows } from './logic.js';
import './styles.css';

function useList(key) {
  const [list, update] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem('miao-' + key));
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('miao-' + key, JSON.stringify(list));
    } catch {}
  }, [key, list]);
  return [list, update];
}
function useCatalog(notify) {
  const [data, setData] = useState({ rows: [], checked: 0 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const requestNumber = useRef(0);
  const load = useCallback(
    async (manual = false) => {
      const request = ++requestNumber.current;
      if (manual) setLoading(true);
      try {
        const response = await fetch('/api/products' + (manual ? '?refresh=1' : ''), {
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw Error('无法获取报价');
        const d = await response.json();
        if (request !== requestNumber.current) return;
        setData(d);
        setFailed(false);
        if (manual) notify('已同步 ' + d.rows.length + ' 件商品的收录报价');
      } catch {
        setFailed(true);
        if (manual) notify('更新失败，请稍后重试');
      } finally {
        if (request === requestNumber.current) setLoading(false);
      }
    },
    [notify],
  );
  useEffect(() => {
    load();
    const events = typeof EventSource !== 'undefined' ? new EventSource('/api/updates') : null;
    let pull;
    if (events)
      events.onmessage = () => {
        clearTimeout(pull);
        if (!document.hidden) pull = setTimeout(() => load(), 400);
      };
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 30000);
    const onVisible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      events?.close();
      clearTimeout(pull);
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);
  const recheck = async (row) => {
    setChecking(true);
    try {
      const r = await fetch('/api/products/' + row.id, { signal: AbortSignal.timeout(16000) });
      const { product, verified } = await r.json();
      if (!verified || !product) throw Error();
      setData((prev) => ({
        ...prev,
        checked: Math.max(prev.checked, product.checked),
        rows: prev.rows.map((p) => (p.id === product.id ? product : p)),
      }));
      notify('已核对商品页报价');
    } catch {
      notify('暂时无法核对，已保留上次报价');
    } finally {
      setChecking(false);
    }
  };
  return { ...data, load, failed, loading, recheck, checking };
}

function App() {
  const [note, say] = useState('');
  const timer = useRef();
  const notify = useCallback((text) => {
    clearTimeout(timer.current);
    say(text);
    timer.current = setTimeout(() => say(''), 2400);
  }, []);
  const { rows, checked, load, failed, loading, checking, recheck } = useCatalog(notify);
  const [saved, setSaved] = useList('favorites'),
    [recent, setRecent] = useList('history');
  const [scope, setScope] = useState('home'),
    [query, setQuery] = useState('');
  const [cat, setCat] = useState(0),
    [filters, setFilters] = useState(emptyFilters),
    [sort, setSort] = useState('default');
  const [modal, setModal] = useState(null),
    [limit, setLimit] = useState(20),
    [scrolled, setScrolled] = useState(false);
  const onClose = () => setModal(null);
  useEffect(() => {
    const listener = () => setScrolled(window.scrollY > 550);
    window.addEventListener('scroll', listener, { passive: true });
    return () => window.removeEventListener('scroll', listener);
  }, []);
  useEffect(() => {
    setLimit(20);
  }, [scope, query, cat, filters, sort]);
  const reset = () => {
    setFilters(emptyFilters);
    setCat(0);
    setSort(scope === 'ranking' ? 'gapDown' : 'default');
  };
  const navigate = (name, input = '') => {
    setScope(name);
    setQuery(input);
    setCat(0);
    setFilters(emptyFilters);
    setSort(name === 'ranking' ? 'gapDown' : 'default');
    document.querySelector('.rail')?.scrollTo({ left: 0 });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const search = (input) => navigate('home', input);
  const toggle = (row) => {
    const liked = saved.includes(row.id);
    setSaved(liked ? saved.filter((s) => s !== row.id) : [row.id, ...saved]);
    notify(liked ? '已取消收藏' : '已加入我的收藏');
  };
  const open = (row) => {
    setModal(row);
    setRecent([row.id, ...recent.filter((s) => s !== row.id)].slice(0, 100));
  };
  const result = useMemo(
    () =>
      selectRows(rows, { cat, filters, sort, scope, query, ids: scope === 'favorites' ? saved : recent }),
    [rows, cat, filters, sort, scope, query, recent, saved],
  );
  const selected = modal?.id ? rows.find((i) => i.id === modal.id) || modal : null;
  const limited = !!(cat || countFilters(filters));
  return (
    <>
      <Header scope={scope} navigate={navigate} />
      <Hero query={query} items={rows} search={search} />
      <main className="wrap">
        <CategoryBar cat={cat} choose={setCat} />
        <Toolbar
          {...{ scope, query, sort, filters, checked }}
          count={result.length}
          clearHistory={() => setModal('confirm')}
          resetSearch={() => search('')}
          changeSort={setSort}
          openFilter={() => setModal('filter')}
          refresh={() => load(true)}
          busy={loading}
        />
        {failed && (
          <p className="error" role="alert">
            未能同步最新报价。{rows.length ? '正在显示已缓存的结果。' : ''}
            <button onClick={() => load(true)}>重试</button>
          </p>
        )}
        {loading && !rows.length ? (
          <div className="grid" aria-label="正在获取报价">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className="skeleton" />
            ))}
          </div>
        ) : result.length ? (
          <>
            <div className="grid">
              {result.slice(0, limit).map((row) => (
                <ProductCard key={row.id} {...{ row, open, toggle }} saved={saved.includes(row.id)} />
              ))}
            </div>
            {limit < result.length && (
              <button className="load-more" onClick={() => setLimit((n) => n + 20)}>
                查看更多
                <ChevronDown />
              </button>
            )}
          </>
        ) : (
          <Empty {...{ scope, query, limited }} reset={limited ? reset : () => navigate('home')} />
        )}
      </main>
      <footer className="wrap">
        <p>
          仅比较已收录的公开报价，实际价格以平台结算页为准。百分比表示同款最低报价比最高报价低的比例。
        </p>
        <p>数据来源　中关村在线 · 购物党 · Apple 官网　｜　时间均为北京时间</p>
      </footer>
      {scrolled && (
        <button
          aria-label="回到顶部"
          className="to-top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp />
        </button>
      )}
      {modal === 'filter' && (
        <Filter
          available={new Set(rows.flatMap((r) => r.offers.map((o) => o.store)))}
          {...{ filters, onClose }}
          apply={(f) => {
            setFilters(f);
            onClose();
          }}
        />
      )}
      {modal === 'confirm' && (
        <Confirm
          onClose={onClose}
          onConfirm={() => {
            setRecent([]);
            onClose();
            notify('浏览记录已清空');
          }}
        />
      )}
      {selected && (
        <Detail
          row={selected}
          saved={saved.includes(selected.id)}
          {...{ toggle, onClose, checking }}
          recheck={() => recheck(selected)}
        />
      )}
      {note && !modal && (
        <div className="toast" role="status">
          {note}
        </div>
      )}
      {note && modal && <ModalNote text={note} />}
    </>
  );
}
function ModalNote({ text }) {
  const target = document.querySelector('dialog');
  return target
    ? createPortal(
        <div className="toast" role="status">
          {text}
        </div>,
        target,
      )
    : null;
}
createRoot(document.getElementById('root')).render(<App />);

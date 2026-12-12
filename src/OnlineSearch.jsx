import React, { useEffect, useState, useRef, useMemo } from 'react';
import { ExternalLink, RefreshCw, LoaderCircle, Search } from 'lucide-react';
import { api } from './endpoints.js';
import { merchant } from './logic.js';
import { ProductImage } from './Explore.jsx';

const providers = ['zol', 'deals', 'dangdang', 'suning'];
const stores = ['京东', '天猫', '淘宝', '拼多多', '苏宁易购', '唯品会'];
const initial = { rows: [], more: false, pending: 0, errors: 0, complete: false };
export const readQuery = () =>
  new URLSearchParams(window.location.search).get('q')?.trim().slice(0, 90) || '';
export function updateQuery(value) {
  if (readQuery() === value) return;
  const url = new URL(window.location.href);
  if (value) url.searchParams.set('q', value);
  else url.searchParams.delete('q');
  window.history.pushState({}, '', url);
}
export function useOnlineSearch(query, revision) {
  const [state, set] = useState(initial);
  const next = useRef(() => {});
  useEffect(() => {
    if (!query) {
      set(initial);
      return;
    }
    const ctrl = new AbortController();
    const map = new Map(),
      pages = new Map();
    let failed = 0,
      busy = 0,
      bookSearch = '';
    const emit = () => {
      const haveMore = providers.filter((k) => pages.has(k));
      if (!ctrl.signal.aborted)
        set({
          query,
          revision,
          bookSearch,
          rows: [...map.values()],
          more: haveMore.length > 0,
          pending: busy,
          errors: failed,
          complete: busy === 0,
        });
    };
    async function batch(names) {
      if (busy || ctrl.signal.aborted) return;
      busy = names.length;
      failed = 0;
      emit();
      await Promise.all(
        names.map(async (source) => {
          const page = pages.get(source) || 1;
          try {
            const args = new URLSearchParams({ q: query, source, page });
            const res = await fetch(api('/api/search?' + args), {
              signal: AbortSignal.any
                ? AbortSignal.any([ctrl.signal, AbortSignal.timeout(12800)])
                : ctrl.signal,
            });
            if (!res.ok) throw Error();
            const { rows, hasMore, directUrl } = await res.json();
            if (source === 'dangdang' && directUrl?.startsWith('https://search.dangdang.com/?key='))
              bookSearch = directUrl;
            let added = 0;
            for (const [i, r] of rows.entries()) {
              if (map.has(r.id)) continue;
              ++added;
              map.set(r.id, { ...r, rank: 60 + page * 200 + i * 4 + providers.indexOf(source) });
            }
            if (hasMore && added) pages.set(source, page + 1);
            else pages.delete(source);
          } catch {
            failed++;
            pages.delete(source);
          } finally {
            busy--;
            emit();
          }
        }),
      );
    }
    next.current = () => batch([...pages.keys()]);
    batch(providers);
    return () => ctrl.abort();
  }, [query, revision]);
  const status = state.query === query && state.revision === revision ? state : initial;
  return useMemo(
    () => ({ ...status, busy: !!query && !status.complete, next: () => next.current() }),
    [status, query],
  );
}

export function SearchInfo({ text, status, retry, externalCount, priceCount }) {
  const { busy, errors } = status;
  return (
    <div className="online-search">
      <div className="search-progress" aria-live="polite">
        {busy ? <LoaderCircle className="spin" /> : <Search />}
        <span>
          {busy
            ? '正在搜索更多商品…'
            : priceCount
              ? priceCount + ' 件有报价' + (externalCount ? ' · ' + externalCount + ' 件需到店查价' : '')
              : externalCount
                ? externalCount + ' 件需到店查价'
                : errors
                  ? '部分来源暂时不可用'
                  : '搜索完成'}
        </span>
        {!busy && (
          <button onClick={retry} className="repeat-query" title="重新搜索">
            <RefreshCw />
            重搜
          </button>
        )}
      </div>
      <div className="online-links">
        <span>去平台搜</span>
        {stores.map((s) => (
          <a href={merchant(s, text)} key={s} rel="noreferrer" target="_blank">
            {s}
            <ExternalLink />
          </a>
        ))}
        {status.bookSearch && (
          <a href={status.bookSearch} rel="noreferrer" target="_blank">
            当当
            <ExternalLink />
          </a>
        )}
      </div>
    </div>
  );
}

export function ShopResults({ items }) {
  const [count, set] = useState(10);
  if (!items.length) return null;
  return (
    <section className="shop-results">
      <h3>
        去店铺查价 <small>平台未公开售价，未计入最低价</small>
      </h3>
      <div className="grid">
        {items.slice(0, count).map((row) => (
          <a key={row.id} href={row.link} rel="noreferrer" target="_blank" className="card store-card">
            <div className="visual">
              <ProductImage row={row} />
            </div>
            <div className="info">
              <h3 title={row.name}>{row.name}</h3>
              <p>{row.spec}</p>
              <div className="card-foot">
                <span>{row.store}</span>
                <b>
                  去查价 <ExternalLink />
                </b>
              </div>
            </div>
          </a>
        ))}
      </div>
      {count < items.length && (
        <button className="load-more" onClick={() => set((n) => n + 20)}>
          查看更多店铺商品
        </button>
      )}
    </section>
  );
}

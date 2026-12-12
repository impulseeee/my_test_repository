import { imageUrl } from './endpoints.js';
import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  History,
  Search,
  Flame,
  LayoutGrid,
  Smartphone,
  Laptop,
  WashingMachine,
  ShoppingBag,
  Soup,
  House,
  X,
  ChevronRight,
  RefreshCw,
  SlidersHorizontal,
  Zap,
  ArrowDown,
  PackageSearch,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  matches,
  categories,
  countFilters,
  money,
  spread,
  stores,
  merchant,
  dated,
  formatTime,
} from './logic.js';

const Bottle = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
    <rect x="5.5" y="9" width="13" height="13" rx="2" />
    <path d="M8.5 9V3a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v6" />
  </svg>
);
const Shoe = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
    <path d="M2.2 16.7c-.7-2.3 1-3.1 3.5-3.8 2.6-.7 5.6-3.3 7.2-6.1l1.7 1.8c1.8 1.6 3.6 1.1 4.5-.4l.8-1.7c1.6 2.4 2.7 6 2 8.2-2.9 1.2-4.6 1.6-7.7 1.6-4 2.1-8.1 3.1-11.4 2.5z" />
    <path d="m11.3 9.2 1.5 1.5m-3.8.3 1.4 1.5m-8.2 3.9c4.5.3 8.2-1.1 11.6-2.8 3.1.1 5.1-.4 8.1-1.8" />
  </svg>
);
const icons = [LayoutGrid, Smartphone, Laptop, WashingMachine, Bottle, Shoe, ShoppingBag, Soup, House];
const hot = ['iPhone 17', 'AirPods Pro', '戴森吹风机', 'Switch 2', '神仙水'];

export function Header({ scope, navigate }) {
  const tab = (key, label, Icon) => (
    <button key={key} onClick={() => navigate(key)} aria-current={scope === key ? 'page' : undefined}>
      {Icon && <Icon />}
      {label}
    </button>
  );
  return (
    <header>
      <div className="wrap nav-inner">
        <button className="logo" onClick={() => navigate('home')}>
          <img width="46" height="42" src={imageUrl('/mark.webp')} alt="" />
          比价喵
        </button>
        <nav>
          {tab('home', '首页')}
          {tab('ranking', '省钱榜单')}
        </nav>
        <div className="personal">
          {tab('favorites', '我的收藏', Heart)}
          <i />
          {tab('history', '最近浏览', History)}
        </div>
      </div>
    </header>
  );
}

export function Hero({ search, items, query }) {
  const [input, setInput] = useState(query),
    [focused, focus] = useState(false);
  const field = useRef();
  useEffect(() => {
    setInput(query);
  }, [query]);
  const apply = (text) => {
    setInput(text);
    focus(false);
    field.current.blur();
    search(text.trim());
  };
  const typed = input.trim().toLowerCase().replace(/\s+/g, '');
  const suggest = focused && typed.length > 0 ? items.filter((p) => matches(p, input)).slice(0, 5) : [];
  return (
    <section className="hero">
      <div className="wrap hero-inner">
        <img src={imageUrl('/mascot.webp')} alt="" fetchPriority="high" className="cat" />
        <div className="hero-copy">
          <h1>
            全网比价，
            <span>
              聪明省钱
              <svg viewBox="0 0 220 18" fill="none" aria-hidden="true">
                <path d="M4 15 Q88 -5 215 11" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              apply(input);
            }}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) focus(false);
            }}
          >
            <Search className="glass" />
            <input
              ref={field}
              aria-label="搜索商品名称或型号"
              placeholder="搜索商品名称或型号"
              maxLength={90}
              autoComplete="off"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                focus(true);
              }}
              onFocus={() => focus(true)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') focus(false);
              }}
            />
            {input && (
              <button
                type="button"
                aria-label="清空搜索"
                className="clear"
                onClick={() => {
                  apply('');
                  field.current.focus();
                }}
              >
                <X />
              </button>
            )}
            <button className="search-submit" type="submit">
              搜索比价
            </button>
            {suggest.length > 0 && (
              <div className="suggestions">
                {suggest.map((i) => (
                  <button key={i.id} type="button" onClick={() => apply(i.name)}>
                    <Search />
                    <span>{i.name}</span>
                    <small>¥{money(i.offers[0].price)}</small>
                  </button>
                ))}
              </div>
            )}
          </form>
          <div className="hot">
            <strong>
              <Flame fill="currentColor" />
              热搜
            </strong>
            {hot.map((x) => (
              <button key={x} onClick={() => apply(x)}>
                {x}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function CategoryBar({ cat, choose }) {
  return (
    <div className="rail" aria-label="商品分类">
      {categories.map((c, i) => {
        const Icon = icons[i];
        return (
          <button
            key={c}
            aria-pressed={cat === i}
            onClick={(e) => {
              choose(i);
              e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
            }}
          >
            <Icon />
            {c}
          </button>
        );
      })}
    </div>
  );
}

const titles = { home: '低价精选', ranking: '省钱榜单', favorites: '我的收藏', history: '最近浏览' };
export function Toolbar({
  scope,
  query,
  resetSearch,
  sort,
  changeSort,
  openFilter,
  filters,
  checked,
  refresh,
  busy,
  clearHistory,
  count,
}) {
  const metric = (key, text, asc) => {
    const current = sort.startsWith(key);
    const up = sort.endsWith('Up');
    return (
      <button
        className="metric"
        aria-pressed={current}
        onClick={() => changeSort(key + ((current ? !up : asc) ? 'Up' : 'Down'))}
      >
        {text}
        <svg
          width="13"
          height="18"
          viewBox="0 0 14 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path opacity={current && !up ? 0.3 : 1} d="m3 7 4-4 4 4" />
          <path opacity={current && up ? 0.3 : 1} d="m3 13 4 4 4-4" />
        </svg>
      </button>
    );
  };
  const countActive = countFilters(filters);
  return (
    <div className="toolbar">
      <div className="heading">
        <h2>
          <Zap fill="currentColor" />
          {query ? '搜索结果' : titles[scope]}
        </h2>
        {query ? (
          <button className="tag" onClick={resetSearch}>
            <span>{query}</span>
            <X />
          </button>
        ) : scope === 'history' && count > 0 ? (
          <button className="status" onClick={clearHistory}>
            <Trash2 />
            清空记录
          </button>
        ) : (
          <button className="status" onClick={refresh} title="获取最新收录报价" aria-label="刷新报价">
            <RefreshCw className={busy ? 'spin' : ''} />
            {busy
              ? '正在更新'
              : checked
                ? dated({ checked })
                  ? '缓存 ' + formatTime(checked, true)
                  : formatTime(checked) + ' 更新'
                : '重新获取'}
          </button>
        )}
      </div>
      <div className="sorter">
        <button aria-pressed={sort === 'default'} onClick={() => changeSort('default')}>
          {scope === 'history' ? '最近浏览' : scope === 'favorites' ? '最新收藏' : '综合推荐'}
        </button>
        {metric('price', '价格', true)}
        {metric('gap', '价差', false)}
        <i />
        <button onClick={openFilter} aria-pressed={!!countActive}>
          <SlidersHorizontal />
          筛选{countActive > 0 && ' (' + countActive + ')'}
        </button>
      </div>
    </div>
  );
}

export function Store({ name }) {
  return (
    <span className="store">
      {name === '淘宝' ? (
        <b className="tao">淘</b>
      ) : stores[name] ? (
        <img alt="" src={imageUrl('/stores/' + stores[name] + '.png')} />
      ) : (
        <b className="store-letter">{name.slice(0, 1)}</b>
      )}
      {name}
    </span>
  );
}

export function ProductImage({ row }) {
  const [failed, setFailed] = useState({ url: row.image, count: 0 });
  const count = failed.url === row.image ? failed.count : 0;
  if (count >= 2) {
    const Icon = icons[row.cat];
    return (
      <div className="missing-image">
        <Icon />
        <span>{row.type || categories[row.cat]}</span>
      </div>
    );
  }
  return (
    <img
      alt={row.name}
      className={'photo ' + (row.image.startsWith('/products/') ? 'studio' : 'retail')}
      referrerPolicy="no-referrer"
      src={
        count === 1 && row.fallback ? row.fallback : imageUrl(row.image) + (count === 1 ? '?retry=1' : '')
      }
      loading={row.rank < 10 ? 'eager' : 'lazy'}
      onError={() => setFailed({ url: row.image, count: count + 1 })}
    />
  );
}

export function ProductCard({ row, saved, toggle, open }) {
  const best = row.offers[0],
    pct = spread(row);
  const note = dated(row) ? '缓存价' : best.terms?.[0] || (row.offers.length > 1 ? '同价' : '');
  return (
    <article className={row.remote ? 'card matched' : 'card'}>
      <button className="card-main" onClick={() => open(row)} aria-label={'查看比价 ' + row.name}>
        <div className={'visual item-' + row.id}>
          <ProductImage row={row} />
        </div>
        <div className="info">
          <h3 title={row.name}>{row.name}</h3>
          <p title={row.title}>{row.spec}</p>
          <div className="offer">
            <strong>
              <span>¥</span>
              {money(best.price)}
            </strong>
            <Store name={best.store} />
          </div>
          <div className="card-foot">
            <span>{row.offers.length} 个平台报价</span>
            <b>
              查看比价
              <ChevronRight />
            </b>
          </div>
        </div>
      </button>
      {pct > 0 && !dated(row) ? (
        <span className="badge" title="比最高收录报价低">
          <ArrowDown />
          {pct < 1 ? '<1' : Math.round(pct)}%
        </span>
      ) : note ? (
        <span className="badge words">{note}</span>
      ) : null}
      <button
        className="like"
        onClick={() => toggle(row)}
        aria-pressed={saved}
        aria-label={(saved ? '取消收藏 ' : '收藏 ') + row.name}
      >
        <Heart fill={saved ? 'currentColor' : 'none'} />
      </button>
    </article>
  );
}

export function SearchElsewhere({ text }) {
  return (
    <div className="more-shops">
      {['京东', '天猫', '拼多多', '苏宁易购'].map((name) => (
        <a key={name} href={merchant(name, text)} rel="noreferrer" target="_blank">
          {name}
          <ExternalLink />
        </a>
      ))}
    </div>
  );
}

export function Empty({ scope, query, reset, limited }) {
  const isSearch = !!query && !limited;
  const label = limited
    ? '没有符合当前条件的商品'
    : isSearch
      ? '暂未找到匹配的公开报价'
      : scope === 'favorites'
        ? '还没有收藏商品'
        : scope === 'history'
          ? '还没有浏览记录'
          : '暂时没有可用报价';
  return (
    <section className="empty">
      <PackageSearch />
      <h3>{label}</h3>
      {isSearch && (
        <>
          <p>试试品牌加型号，或去上方平台用原关键词搜索。</p>
        </>
      )}
      {scope === 'favorites' && !limited && <p>点击商品右上角的爱心，就能在这里查看。</p>}
      <button className="reset" onClick={reset}>
        {limited ? '清除筛选' : '返回首页'}
      </button>
    </section>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { X, Heart, ExternalLink, Sparkles, RefreshCw } from 'lucide-react';
import { stores, emptyFilters, difference, money, advice, merchant, dated, formatTime } from './logic.js';
import { ProductImage, Store, SearchElsewhere } from './Explore.jsx';

function Dialog({ title, onClose, kind, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      node.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={kind}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      onCancel={onClose}
    >
      <div className="dialog-content">
        <button className="close-dialog" aria-label="关闭" onClick={onClose}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export function Filter({ filters, apply, onClose, available }) {
  const [values, setValues] = useState(filters);
  const { min, max, multi, platforms } = values;
  const invalid = max !== '' && Number(min) > Number(max);
  return (
    <Dialog kind="filter-dialog" title="筛选商品" onClose={onClose}>
      <h2>筛选商品</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) apply(values);
        }}
      >
        <h3>最低报价范围（元）</h3>
        <div className="range">
          {['min', 'max'].map((key) => (
            <React.Fragment key={key}>
              {key === 'max' && <span>至</span>}
              <input
                type="number"
                aria-label={key === 'min' ? '最低价' : '最高价'}
                step="0.01"
                min="0"
                placeholder={key === 'min' ? '最低价' : '最高价'}
                value={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
              />
            </React.Fragment>
          ))}
        </div>
        {invalid && <p role="alert">最高价不能低于最低价</p>}
        <h3>最低价所在平台</h3>
        <div className="choices">
          {Object.keys(stores)
            .filter((n) => available.has(n))
            .map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={platforms.includes(s)}
                onClick={() =>
                  setValues({
                    ...values,
                    platforms: platforms.includes(s) ? platforms.filter((i) => i !== s) : [...platforms, s],
                  })
                }
              >
                <Store name={s} />
              </button>
            ))}
        </div>
        <label>
          <input
            type="checkbox"
            checked={multi}
            onChange={(e) => setValues({ ...values, multi: e.target.checked })}
          />
          仅看多平台报价
        </label>
        <div className="filter-actions">
          <button type="button" onClick={() => setValues(emptyFilters)}>
            重置
          </button>
          <button className="primary" type="submit" disabled={invalid}>
            应用筛选
          </button>
        </div>
      </form>
    </Dialog>
  );
}
export function Detail({ row, saved, toggle, onClose, recheck, checking }) {
  const best = row.offers[0];
  const searchTerm = shoppingKeyword(row);
  const quotedAt = row.quoted || row.checked;
  const valid = row.offers.length > 1;
  return (
    <Dialog kind="detail" title={row.name + ' 平台比价'} onClose={onClose}>
      <div className="summary">
        <div className="mini">
          <ProductImage row={row} />
        </div>
        <div>
          <h2>{row.name}</h2>
          <p>{row.spec}</p>
          <div className="top-price">
            <strong>
              <span>¥</span>
              {money(best.price)}
            </strong>
            <small>
              {dated(row)
                ? '缓存报价'
                : valid
                  ? '最低报价'
                  : best.terms?.some((t) => t.startsWith('需买'))
                    ? '折合单价'
                    : '参考报价'}
            </small>
          </div>
        </div>
      </div>
      <div className="detail-heading">
        <h3>平台比价</h3>
        <button
          aria-label={saved ? '取消收藏' : '收藏商品'}
          aria-pressed={saved}
          onClick={() => toggle(row)}
        >
          <Heart fill={saved ? 'currentColor' : 'none'} />
          {saved ? '已收藏' : '收藏'}
        </button>
      </div>
      <Comparison row={row} />
      <div className="extra">
        <span>去平台搜索</span>
        <SearchElsewhere text={searchTerm} />
      </div>
      <div className="sources">
        <span>
          来源　
          <a target="_blank" rel="noreferrer" href={row.sourceUrl}>
            {row.source}
            <ExternalLink />
          </a>
          {row.offers.some((o) => o.store === 'Apple 官网') ? '、Apple 官网' : ''} ·{' '}
          {formatTime(quotedAt, true)} {row.quoted ? '发布' : '查询'}
        </span>
        {row.id.startsWith('z') && (!row.remote || row.canVerify) && (
          <button disabled={checking} onClick={recheck}>
            <RefreshCw className={checking ? 'spin' : ''} />
            {checking ? '查询中' : '重新查询'}
          </button>
        )}
      </div>
      <details>
        <summary>报价说明</summary>
        <p>
          仅比较已收录的同型号公开报价。价差百分比为最高价与最低价之差占最高价的比例。部分主图为示意图，配色与图中活动价仅供参考。运费、地区、库存、会员及优惠资格可能影响实付，请以下单页为准。
        </p>
        <p>{row.title}</p>
        {row.offers.map((o) => (
          <p key={o.store}>
            {o.shop || o.store} · {formatTime(o.checked || row.checked, true)} 查询
          </p>
        ))}
      </details>
    </Dialog>
  );
}

export function Confirm({ onClose, onConfirm }) {
  return (
    <Dialog title="清空记录" kind="confirm" onClose={onClose}>
      <h2>清空最近浏览？</h2>
      <p>将删除此浏览器中的浏览记录，收藏会保留。</p>
      <div className="filter-actions">
        <button onClick={onClose}>取消</button>
        <button className="primary" onClick={onConfirm}>
          确认清空
        </button>
      </div>
    </Dialog>
  );
}

function shoppingKeyword(row) {
  return row.id.startsWith('z') ? row.title : row.name.slice(0, 32);
}
export function Comparison({ row }) {
  const best = row.offers[0];
  const valid = row.offers.length > 1;
  const searchTerm = shoppingKeyword(row);
  return (
    <>
      <div className="platforms">
        {row.offers.map((o) => {
          const delta = difference(o.price, best.price);
          return (
            <div key={o.store} className={'store-line ' + (!delta ? 'cheapest' : '')}>
              <Store name={o.store} />
              <strong>
                <span>¥</span>
                {money(o.price)}
              </strong>
              {delta ? (
                <span className="difference">贵 ¥{money(delta)}</span>
              ) : (
                <span className="lowest">
                  {dated(row)
                    ? '缓存价'
                    : !valid
                      ? '已收录'
                      : row.offers[1].price === best.price
                        ? '并列最低'
                        : '当前最低'}
                </span>
              )}
              <a
                className="primary"
                href={o.link || merchant(o.store, searchTerm)}
                target="_blank"
                rel="noreferrer"
              >
                {o.link ? '查看商品' : '平台查价'}
                <ExternalLink />
              </a>
            </div>
          );
        })}
      </div>
      {best.detail && (
        <div className="terms">
          <b>优惠条件</b>
          {best.detail}
        </div>
      )}
      <div className="advice">
        <h3>
          <Sparkles />
          选购建议
        </h3>
        <p>{advice(row)}</p>
      </div>
    </>
  );
}

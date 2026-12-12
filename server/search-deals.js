import { parseDeals } from './sources.js';

const categories = [
  [
    8,
    /纸巾|卷纸|抽纸|湿巾|清洁|洗衣液|洗衣粉|洗衣凝珠|牙膏|牙刷|猫粮|猫砂|狗粮|宠物|床单|被芯|枕头|保温杯|纸尿裤|奶瓶|尿不湿|洗洁精/,
  ],
  [
    1,
    /手机|耳机|相机|摄像机|镜头|数码|蓝牙音箱|投影仪|无人机|充电宝|充电器|数据线|智能手表|手环|掌机|游戏机|iphone|airpods|switch|playstation|xbox/i,
  ],
  [
    2,
    /电脑|笔记本|平板|键盘|鼠标|显示器|硬盘|内存条|主板|显卡|处理器|路由器|办公|打印机|打印纸|复印纸|扫描仪|macbook|ipad|ssd|cpu|rtx/i,
  ],
  [
    3,
    /洗衣机|吹风机|空调|电视|洗碗机|冰箱|空炸锅|空气炸锅|电饭|微波炉|电磁炉|咖啡机|破壁机|榨汁机|扫地机|吸尘器|热水器|电热水壶|净化器|取暖器|净水器|风扇|油烟机|剃须刀/,
  ],
  [
    4,
    /面霜|精华|面膜|眼霜|护肤|粉底|彩妆|唇膏|口红|化妆|防晒|洁面|卸妆|洗面奶|保湿|香水|护发|洗发|洗头膏|沐浴露/,
  ],
  [5, /登山|户外|健身|露营|帐篷|徒步|运动|跑步|跑鞋|篮球|足球|羽毛球|自行车|骑行|瑜伽|哑铃|冲锋衣/],
  [
    6,
    /服装|饰品|吊坠|手镯|项链|手链|上衣|外套|毛衣|羽绒|童装|夹克|背心|裤|裙|鞋|袜|箱包|挎包|背包|手提包|行李箱|衬衫|卫衣|T恤|内衣|文胸|围巾|帽子/i,
  ],
  [
    7,
    /大米|面粉|调味|矿泉水|饮用水|纯净水|牛奶|鲜奶|奶粉|酸奶|乳品|酸乳|可乐|汽水|气泡水|果汁|凉茶|饮料|咖啡|奶茶|饼干|蛋糕|巧克力|糖果|坚果|水果|苹果梨|瓜子|方便面|泡面|面包|鸡蛋|牛肉|猪肉|海鲜|生鲜|杂粮|生抽|酱油|花生油|橄榄油|食用油|零食|白酒|啤酒|红酒|茶叶/,
  ],
];

export function classifyProduct(name, type = '', fallback = 8) {
  for (const field of [type, name]) {
    const match = categories.find(([, re]) => re.test(field));
    if (match) return match[0];
  }
  return fallback;
}

const compact = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s,，。、·\/_()（）-]+/gu, '');
const phoneExtras =
  /手机壳|手机膜|手机套|钢化膜|保护壳|保护膜|保护套|手机贴膜|数据线|充电器|手机支架|手机挂绳|屏幕总成|手机链|手机包|手机配件|镜头膜|防窥膜|手机散热|手机背夹|手机卡|手机座|翻新服务|维修服务/i;
const phoneType =
  /^(?:(?:智能|折叠|老年|游戏|儿童|老人|[345]G|卫星|拍照|全网通|大屏)*手机|iphone\s*\d.*)$/i;
export function matchesProduct(row, query) {
  const raw = String(query ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase();
  const q = compact(raw);
  if (!q) return false;
  const type = row.type || '';
  const headline = [row.name, row.title, type].filter(Boolean).join(' ');
  const text = compact(headline);
  const wantsPhone = /手机$|iphone\d*([a-z]+)?$/.test(q) && !phoneExtras.test(q);
  if (wantsPhone) {
    if (phoneExtras.test(type) || (!phoneType.test(type) && phoneExtras.test(headline))) return false;
    if (q === '手机')
      return phoneType.test(type) || (!type && /智能手机|[45]G手机|iphone\s*\d/i.test(headline));
  }
  if (q === '鞋' && !/鞋$|靴$|鞋款/.test(type || row.name)) return false;
  if (q === '洗衣机' && /清洁剂|槽清洁|清洗剂|防尘罩|底座|排水管|清洗服务/.test(type || row.name))
    return false;
  if (q === '耳机' && /耳机套|耳机壳|耳机包|保护套|耳塞套|充电仓/.test(type || row.name)) return false;
  return raw
    .split(/\s+/)
    .map(compact)
    .every((term) => text.includes(term));
}

export async function searchDeals(query, page = 1) {
  const q = String(query ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/gu, ' ');
  page = Number(page);
  if (!q || q.length > 90 || !Number.isInteger(page) || page < 1 || page > 20)
    return { rows: [], hasMore: false };
  const params = new URLSearchParams({
    format: 'json',
    page: String(page),
    ps: '40',
    query: q,
    class: 'all',
  });
  const api = 'https://www.gwdang.com/api/promotion_discount?' + params;
  const res = await fetch(api, {
    redirect: 'manual',
    signal: AbortSignal.timeout(6000),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'BijiaMiao/1.0 (+comparison search; price reference)',
    },
  });
  if (
    !res.ok ||
    !res.headers.get('content-type')?.includes('json') ||
    Number(res.headers.get('content-length')) > 2500000
  ) {
    await res.body?.cancel();
    throw new Error('优惠来源暂时不可用');
  }
  const body = await res.text();
  if (body.length > 2500000) throw new Error('优惠来源响应过大');
  const data = JSON.parse(body);
  if (!Array.isArray(data.list)) throw new Error('未收到有效的优惠列表');
  const url = 'https://www.gwdang.com/v2/home/all?query=' + encodeURIComponent(q);
  const feed = { id: 'discount-query', cat: 8, source: '购物党', url };
  const list = data.list
    .slice(0, 40)
    .filter((v) => /^\d+(?:-\d+)?$/.test(v?.dp_id) && Number.isFinite(Number(v.price)));
  const unique = new Map();
  for (const row of parseDeals(list, feed, Date.now())) {
    if (!matchesProduct(row, q)) continue;
    const previous = unique.get(row.id);
    if (previous && previous.quoted >= row.quoted) continue;
    row.cat = classifyProduct(row.title, row.type);
    if (/手机$/.test(row.type) && phoneType.test(row.type)) row.type = '智能手机';
    unique.set(row.id, row);
  }
  return { rows: [...unique.values()], hasMore: page < 20 && page * 40 < Number(data.count) };
}

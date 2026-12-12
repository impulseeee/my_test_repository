export const categories = [
  '全部分类',
  '手机数码',
  '电脑办公',
  '家用电器',
  '美妆护肤',
  '运动户外',
  '服饰鞋包',
  '食品饮料',
  '家居日用',
];
export const stores = {
  京东: 'jd',
  天猫: 'tmall',
  拼多多: 'pdd',
  淘宝: 'taobao',
  唯品会: 'vip',
  'Apple 官网': 'apple',
  当当: '',
  苏宁易购: '',
};
export const emptyFilters = { min: '', max: '', platforms: [], multi: false };
export const countFilters = (f) => Number(!!(f.min || f.max)) + f.platforms.length + Number(f.multi);
export const difference = (n, m) => Math.round((n - m) * 100) / 100;
export const money = (n) => Number(n.toFixed(2)).toString();
export const gap = (item) => difference(item.offers.at(-1).price, item.offers[0].price);
export const spread = (item) => (100 * gap(item)) / item.offers.at(-1).price;
export const dated = (i) => Date.now() - i.checked > 30 * 60000;
export const formatTime = (time, day = false) =>
  new Date(time).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    ...(day ? { day: '2-digit', month: '2-digit' } : {}),
  });
const normalize = (text) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\-.,·()（）/+_]+/g, '');
const synonyms = [
  ['苹果', 'apple'],
  ['oppo', '欧珀'],
  ['机械键盘', '机械式键盘'],
  ['漫步者', 'edifier'],
  ['联想', 'lenovo'],
  ['索尼', 'sony'],
  ['任天堂', 'nintendo'],
  ['戴森', 'dyson'],
  ['吹风机', '电吹风'],
  ['耐克', 'nike'],
  ['飞马', 'pegasus'],
  ['小米', 'xiaomi'],
  ['华为', 'huawei'],
  ['罗技', 'logitech'],
  ['sk2', 'skii', '神仙水'],
  ['富士', 'fujifilm'],
  ['无线耳机', '蓝牙耳机'],
  ['移动电源', '充电宝'],
  ['红米', 'redmi'],
  ['三星', 'samsung'],
  ['跑鞋', '跑步鞋'],
  ['耳塞', '耳机'],
  ['手提电脑', '笔记本'],
];
function searchable(row) {
  let text = normalize([row.name, row.spec, row.title, row.type].join(' '));
  if (text.includes('iphone')) text += '苹果手机';
  if (text.includes('airpods')) text += '蓝牙耳机';
  if (text.includes('macbook')) text += '笔记本电脑';
  if (text.includes('ipad')) text += '平板电脑';
  if (text.includes('switch2')) text += 'ns2';
  if (text.includes('switch')) text += '任天堂';
  if (text.includes('redmi') || text.includes('红米')) text += '小米';
  return (
    text +
    synonyms
      .filter((group) => group.some((s) => text.includes(s)))
      .flat()
      .join('')
  );
}
function parts(query) {
  return query
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/欧珀|欧泊(?=\s*enco)/g, 'oppo')
    .replace(/(enco)\s*(free|air|buds|x)\s*(\d+)/g, '$1$2$3')
    .replace(/(enco\w*?\d+)\s*(?:代)?(?:无线蓝牙耳机|真无线耳机|蓝牙耳机|耳机)$/g, '$1')
    .replace(/(?:苹果|apple)\s*(?=\d{2})/g, 'iphone')
    .replace(/(?:iphone|switch|小米|华为|红米|ipad|荣耀|airpods|macbook)\s+\d+/g, (s) =>
      s.replace(/\s/g, ''),
    )
    .replace(/(苹果|索尼|罗技|华为|戴森|耐克|任天堂|富士|三星|小米(?!\d)|红米(?!\d))/g, ' $1 ')
    .split(/\s+/)
    .map(normalize)
    .filter(Boolean);
}
export function matches(row, query) {
  const terms = parts(query);
  const text = searchable(row);
  return terms.every((word) => text.includes(word));
}
export function selectRows(
  items,
  { query = '', cat = 0, filters = emptyFilters, sort = 'default', scope = 'home', ids = [] },
) {
  const words = parts(query);
  const { min, max, multi, platforms } = filters;
  const saved = ['history', 'favorites'].includes(scope);
  const order = new Map(ids.map((id, i) => [id, i]));
  const out = items.filter((row) => {
    if (saved && !order.has(row.id)) return false;
    if (cat && cat !== row.cat) return false;
    if (!row.offers.length || (multi && row.offers.length < 2) || (scope === 'ranking' && !gap(row)))
      return false;
    if (!row.remote && words.includes('手机') && row.type !== '智能手机') return false;
    if (words.length && !row.remote) {
      const text = searchable(row);
      if (query !== categories[row.cat] && !words.every((w) => text.includes(w))) return false;
    }
    const price = row.offers[0].price;
    if ((min !== '' && price < Number(min)) || (max !== '' && price > Number(max))) return false;
    return !platforms.length || row.offers.some((o) => o.price === price && platforms.includes(o.store));
  });
  const cmp = {
    default: saved ? (a, b) => order.get(a.id) - order.get(b.id) : (a, b) => a.rank - b.rank,
    priceUp: (a, b) => a.offers[0].price - b.offers[0].price,
    priceDown: (a, b) => b.offers[0].price - a.offers[0].price,
    gapDown: (a, b) => spread(b) - spread(a),
    gapUp: (a, b) => spread(a) - spread(b),
  };
  return out.sort(cmp[sort]);
}
export function merchant(store, terms) {
  const q = encodeURIComponent(terms);
  return {
    京东: 'https://search.jd.com/Search?enc=utf-8&keyword=' + q,
    淘宝: 'https://s.taobao.com/search?q=' + q,
    天猫: 'https://list.tmall.com/search_product.htm?q=' + q,
    拼多多: 'https://mobile.yangkeduo.com/search_result.html?search_key=' + q,
    苏宁易购: 'https://search.suning.com/' + q + '/',
    唯品会: 'https://category.vip.com/suggest.php?keyword=' + q,
  }[store];
}
const buyingTips = [
  [/图书/, '核对 ISBN、版次、装帧与册数，注意区分单册和整套价格。'],
  [/猫粮|狗粮|宠物食品/, '按每公斤价格比较，核对适用年龄、配方、保质期及开封后的保存要求。'],
  [/洗衣液|洗衣粉|洗洁精/, '比较每公斤价格和建议用量，留意袋装补充液与瓶装的区别。'],
  [/牙膏/, '核对净含量与支数，按每 100 克的到手价比较。'],
  [/乐高|积木/, '按套装编号、零件数量和版本核对同款，注意区分成品和单独配件。'],
  [/头戴式|WH-1000X/, '核对耳机是否为国行全新机，确认收纳盒、连接线及拆封退换条件。'],
  [/耳机|AirPods/i, '留意国行保修和拆封退换规定，确认是否包含充电盒。'],
  [/Switch|掌上游戏机/, '确认主机地区版本、联机服务和保修范围，区分单机版和游戏套装。'],
  [/数码相机/, '核对机身、镜头及配件清单，确认是否支持当地官方保修。'],
  [/鼠标|键盘/, '核对接口、连接方式及接收器配置，无线款还要确认系统兼容性。'],
  [/显示器/, '先看分辨率、刷新率和视频接口，确认坏点退换规则及支架配置。'],
  [/路由器/, '按宽带速率和房屋面积选型号，核对网口速率和套装数量。'],
  [/充电宝/, '比较额定容量和输出功率，出行使用前确认认证标识及携带要求。'],
  [/手表|手环/, '核对表盘尺寸和手机兼容性，留意蓝牙版与蜂窝版的区别。'],
  [/电吹风|吹风机/, '比较风嘴和支架等配件清单，确认国内适用电压及保修范围。'],
  [/净化器|净水器/, '比较滤芯更换周期与价格，估算一年的耗材支出再决定。'],
  [/电视机/, '先确认屏幕尺寸和安装空间，问清挂架、送装和上楼费用。'],
  [/空调/, '按房间面积匹配制冷量，提前确认铜管、支架和高空作业收费。'],
  [/冰箱|洗衣机/, '核对入户通道和预留尺寸，提前确认上楼、安装及旧机回收费用。'],
  [/扫地机器人/, '核对基站尺寸、水箱版或上下水版，比较耗材价格和安装费用。'],
  [/电动牙刷|剃须刀/, '核对替换头数量和后续耗材单价，确认拆封后退换规定。'],
  [/跑步鞋|跑鞋|运动鞋|短靴/, '按货号核对配色及尺码，优先选支持试穿退换的店铺。'],
  [/背包|挎包|双肩包|箱包/, '按标注尺寸核对容量、材质和重量，留意不同大小的同名款。'],
  [/咖啡机/, '确认兼容的咖啡豆、胶囊或粉碗规格，比较清洁耗材和保修费用。'],
];
export function advice(item) {
  const [first, next] = item.offers;
  const delta = next && difference(next.price, first.price);
  const tips = [
    '',
    '确认型号、容量和国行保修，留意是否需要以旧换新。',
    '核对处理器、内存和存储配置，确认是否包含原厂保修。',
    '核对具体型号和配件，结算前确认配送及安装费用。',
    '核对单瓶容量、保质期和店铺授权，套装建议按正装毫升数比价。',
    '核对配色、尺码和退换规则，避免不同规格的价格混在一起。',
    '确认尺码、材质和退换运费，优先选择支持试穿退换的商家。',
    '对照净含量、包装数量和保质期，按每份到手价比较。',
    '核对尺寸、件数和材质，留意大件运费。',
  ];
  const tip =
    buyingTips.find(([pattern]) => pattern.test(item.type + ' ' + item.name + ' ' + item.spec))?.[1] ||
    tips[item.cat];
  const promo = first.terms?.some((t) => t.includes('补贴'))
    ? '该价格含补贴，请先确认收货地区和个人资格。'
    : '';
  const quantity = first.terms?.find((t) => t.startsWith('需买'));
  const bulk = quantity ? '标价为折算单价，' + quantity + '，请同时核对订单总额。' : '';
  if (item.checked && dated(item)) return '当前显示缓存报价，建议先去平台核对库存和实付金额。' + tip;
  let head;
  if (!next)
    head = '目前仅收录' + first.store + '报价，暂时无法判断跨平台最低价。可用下方入口核对其他平台。';
  else if (!delta)
    head = first.store + '与' + next.store + '并列最低，建议优先比较运费、发货时间和售后服务。';
  else
    head =
      first.store +
      '报价最低，比' +
      next.store +
      '便宜 ¥' +
      money(delta) +
      '。' +
      (delta / first.price < 0.03
        ? '价差较小，可优先考虑退换货和配送体验。'
        : '若优惠条件和售后相同，可优先考虑' + first.store + '。');
  return head + promo + bulk + tip;
}

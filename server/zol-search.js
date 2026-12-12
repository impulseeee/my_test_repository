import { parseZol } from './sources.js';
import { fromGBK } from './encoding.js';

// Public ZOL category routes. Only these curated paths can be requested.
const categories = [
  [1, 'phonebattery', '手机电池'],
  [1, 'cellcharger', '充电器 充电头'],
  [1, 'datacable', '数据线 充电线'],
  [1, 'mobile_phone_heat_sink', '手机散热器'],
  [1, 'mobile-base', '手机底座'],
  [1, 'mobile-laoding', '手机贴膜'],
  [1, 'mobile-demeo', '手机保护套'],
  [1, 'mobile-car-accessories', '手机车载配件'],
  [1, 'phone_annex', '手机其它附件'],
  [1, 'photography_accessories', '拍照配件'],
  [1, 'mobile_phone_signal_intensifier', '手机信号增强器'],
  [1, 'game_assistance', '手游辅助'],
  [1, 'interphone', '对讲机'],
  [1, 'telephone', '电话机'],
  [1, 'action_camera', '运动相机'],
  [1, 'lens', '镜头'],
  [1, 'micro_ptz_camera', '微云台相机'],
  [1, 'polaroid', '拍立得'],
  [1, 'flash_memory', '闪存卡 内存卡 SD卡'],
  [1, 'readcard', '读卡器'],
  [1, 'membrane', '相机贴膜'],
  [1, 'filter', '滤镜'],
  [1, 'hand_held_stabilizer', '稳定器'],
  [1, 'tripod', '三脚架'],
  [1, 'lens_hood', '遮光罩'],
  [1, 'flash', '闪光灯'],
  [1, 'flash-accessories', '闪光灯配件'],
  [1, 'fill_light', '补光灯'],
  [1, 'battery', '相机电池'],
  [1, 'power_adapter', '相机充电器'],
  [1, 'audio_player', '音频播放器'],
  [1, 'mp4_player', 'MP4'],
  [1, 'microphone', '耳机 耳麦'],
  [1, 'interpreter', '翻译机'],
  [1, 'bluetoothspeaker', '蓝牙音响 蓝牙音箱'],
  [1, 'portablespeaker', '户外便携音响'],
  [1, 'housespeaker', '家居床头音响'],
  [1, 'loudspeaker', '扩音器'],
  [1, 'usb_flash_drive', 'U盘'],
  [1, 'move_disk', '移动硬盘 移动硬盘'],
  [1, 'ebook', '电子书'],
  [1, 'digital_record_pen', '录音笔'],
  [1, 'webcams', '摄像头'],
  [1, 'maikefeng', '麦克风 话筒'],
  [1, 'digi_frame', '数码相框'],
  [1, 'electronic_dictionary', '电子词典'],
  [1, 'intelligentbracelet', '智能手环'],
  [1, 'smart_glasses', '智能眼镜'],
  [1, 'intelligentheadhoop', '智能头箍'],
  [1, 'intelligentclothing', '智能服饰'],
  [1, 'smart_tracker', '智能跟踪器'],
  [1, 'head-mounted-display-device', 'VR眼镜'],
  [1, 'intelligent-necklace', '智能项链'],
  [1, 'intelligent-ring', '智能戒指'],
  [1, 'game', '游戏机'],
  [1, 'gamepad', '手柄'],
  [1, 'wheel', '方向盘'],
  [1, 'yxjt', '游戏机套'],
  [1, 'screen_protector', '游戏机贴膜'],
  [1, 'yxjcdq', '游戏机充电器'],
  [1, 'joystick', '游戏摇杆'],
  [1, 'play_around', '游戏周边'],
  [1, 'gaming_peripheral', '电竞椅 电脑椅'],
  [1, 'cell_phone', '智能手机 手机 安卓机'],
  [1, 'digital_camera', '数码相机 相机 微单 单反'],
  [1, 'digital_camcorder', '摄像机'],
  [1, 'gpswatch', '智能手表 运动手表 手表'],
  [1, 'zsyxj', '掌上游戏机 掌机'],
  [1, 'pocketpower', '移动电源 充电宝'],
  [1, 'speaker', '音箱 音响'],
  [2, 'ultrabook', '超极本'],
  [2, 'notebook_bag', '笔记本包'],
  [2, 'notebook_battery', '笔记本电池'],
  [2, 'notebook_powersource', '笔记本电源适配器'],
  [2, 'dockingstation_cradle', '扩展坞'],
  [2, 'notebook_film', '笔记本膜'],
  [2, 'notebook_accessories', '笔记本配件'],
  [2, 'notebook_holder', '笔记本支架'],
  [2, 'tablepc_film', '平板贴膜'],
  [2, 'vehicle_equipment', '车载设备'],
  [2, 'cable', '连接线'],
  [2, 'mini-desktop_pc', '迷你台式电脑'],
  [2, 'all-in-one_pc', '一体电脑'],
  [2, 'workstation', '工作站'],
  [2, 'mini_pc', '准系统'],
  [2, 'cpu', 'CPU 处理器'],
  [2, 'memory', '内存 内存条'],
  [2, 'case', '机箱'],
  [2, 'cooling_product', '散热器'],
  [2, 'solid_state_drive', '固态硬盘 固态 SSD'],
  [2, 'dvdrw', '光驱'],
  [2, 'sound_card', '声卡'],
  [2, 'diy_host', 'DIY组装电脑'],
  [2, 'notebook_desk', '电脑桌'],
  [2, 'keyboards_mouse', '键鼠套装'],
  [2, 'mice', '鼠标'],
  [2, 'keyboard', '键盘 机械键盘'],
  [2, 'mouse_dian', '鼠标垫'],
  [2, 'mouse_dianjiao', '键鼠配件'],
  [2, 'shouxiehuihua', '数位板'],
  [2, 'speaker_accessories', '音箱配件'],
  [2, 'video_capture', '视频采集卡'],
  [2, 'video_card', 'TV卡'],
  [2, 'laser_printers', '激光打印机'],
  [2, 'inkjet_printers', '喷墨打印机'],
  [2, 'all-in-one_printer', '多功能一体机'],
  [2, 'large_format', '大幅面打印机'],
  [2, 'scanner', '扫描仪'],
  [2, 'gaopaiyi', '高拍仪'],
  [2, 'fax', '传真机'],
  [2, 'copier', '复印机'],
  [2, 'dye-sublimation_printer', '照片打印机'],
  [2, 'dot-matrix_printer', '针式打印机'],
  [2, 'label_printer', '标签打印机'],
  [2, 'card_printer', '证卡打印机'],
  [2, 'line_printer', '行式打印机'],
  [2, '3d_printer', '3D打印机'],
  [2, '3d_scanner', '3D扫描仪'],
  [2, '3dmaterial', '3D打印耗材'],
  [2, 'ink_box', '墨盒'],
  [2, 'projector_stand', '投影展台'],
  [2, 'screens', '投影幕布'],
  [2, 'hanging_holder', '显示器支架'],
  [2, 'flat_panel_meeting', '会议平板'],
  [2, 'education_tablet', '教育平板'],
  [2, 'servercpu', '服务器CPU'],
  [2, 'servermemory', '服务器内存'],
  [2, 'serverhd', '服务器硬盘'],
  [2, 'servermotherboard', '服务器主板'],
  [2, 'wireless_nic', '无线网卡'],
  [2, 'wireless_router', '无线路由器 wifi路由器'],
  [2, 'switches', '交换机'],
  [2, 'router', '路由器 路由'],
  [2, 'nas_networkstorage', '网络存储'],
  [2, 'notebook', '笔记本电脑 笔记本 游戏本 轻薄本 笔电 电脑'],
  [2, 'desktop_pc', '台式电脑 台式机'],
  [2, 'tablepc', '平板电脑 平板'],
  [2, 'motherboard', '主板'],
  [2, 'vga', '显卡'],
  [2, 'lcd', '显示器 电竞屏'],
  [2, 'power', '电脑电源'],
  [2, 'hard_drives', '机械硬盘 硬盘'],
  [2, 'printer', '打印机'],
  [2, 'projector', '投影机 投影仪'],
  [2, 'server', '服务器'],
  [3, 'air-condition', '空调'],
  [3, 'washer', '洗衣机'],
  [3, 'winia', '壁挂洗衣机'],
  [3, 'clothing_care_machine', '衣物护理机'],
  [3, 'clothes_dryer', '干衣机'],
  [3, 'icebox', '冰箱'],
  [3, 'air_environment_unit', '空气环境机'],
  [3, 'ice_bin', '冷冻柜 冰柜'],
  [3, 'gradevin', '酒柜'],
  [3, 'the_ice_bar', '冰吧'],
  [3, 'guajia_tv', '电视挂架'],
  [3, 'remoter_all-purpose', '遥控器'],
  [3, 'set-top_box', '机顶盒'],
  [3, 'dizuo_tv', '电视底座'],
  [3, 'washing_machine', '内衣裤清洗机'],
  [3, 'shoe_washing_machine', '洗鞋机'],
  [3, 'the_echo_wall', '回音壁'],
  [3, 'home-theater', '家庭影院'],
  [3, 'rmt-c', '点歌机'],
  [3, 'acoustics', '迷你音响'],
  [3, 'hd-player', '电视播放器'],
  [3, 'dvd_play', 'DVD播放器'],
  [3, 'blu-ray', '蓝光播放器'],
  [3, 'long_playing', '黑胶唱片机'],
  [3, 'video-accessory', '影音线材'],
  [3, 'av-acoustics', 'AV音箱'],
  [3, 'wireless-hd', '无线高清'],
  [3, 'live_broadcast_equipment', '直播设备'],
  [3, 'gas_cooker', '燃气灶'],
  [3, 'integrated-stove', '集成灶'],
  [3, 'electromagnetic_stove', '电磁灶'],
  [3, 'integrated_steaming_and_baking_machine', '蒸烤一体机'],
  [3, 'waterheater', '热水器'],
  [3, 'electrical_waterheater', '电热水器'],
  [3, 'gas_waterheater', '燃气热水器'],
  [3, 'solar_waterheater', '太阳能热水器'],
  [3, 'central_waterheater', '中央热水器'],
  [3, 'electrothermal_faucet', '电热水龙头'],
  [3, 'bath_warmer', '浴霸'],
  [3, 'ventilating_fan', '排气换气扇'],
  [3, 'dishwasher', '洗碗机'],
  [3, 'integrated_flume', '集成水槽'],
  [3, 'disinfection_cabinet', '消毒柜'],
  [3, 'hand_dryer', '干手器'],
  [3, 'liang_ba', '凉霸'],
  [3, 'rice_cooker', '电饭煲 电饭锅'],
  [3, 'pressure_cooker', '电压力锅'],
  [3, 'electric_cooker', '电炖锅'],
  [3, 'airfryer', '空气炸锅'],
  [3, 'disposer', '垃圾处理器'],
  [3, 'induction_cooker', '电磁炉'],
  [3, 'radiant_cooker', '电陶炉'],
  [3, 'microwave_oven', '微波炉'],
  [3, 'electrical_pan', '电饼铛'],
  [3, 'electric-oven', '烤箱'],
  [3, 'steam-box', '蒸箱'],
  [3, 'toaster', '面包机'],
  [3, 'noodle-maker', '面条机'],
  [3, 'soybean-milk-extractor', '豆浆机'],
  [3, 'wall-breaking-machine', '破壁机'],
  [3, 'central_purifier', '中央空气净化器'],
  [3, 'electric_heater', '电暖器'],
  [3, 'electric_heating_table', '电暖桌'],
  [3, 'cleaner', '吸尘器 吸尘机'],
  [3, 'sweeping_robot', '扫地机器人'],
  [3, 'window_cleaning_robot', '擦窗机器人'],
  [3, 'air-cooler', '空调扇'],
  [3, 'electric_fan', '电风扇 风扇'],
  [3, 'humidifier', '加湿器'],
  [3, 'exsiccator', '除湿机'],
  [3, 'mites_machine', '除螨机'],
  [3, 'electric-iron', '电熨斗'],
  [3, 'radio', '收音机'],
  [3, 'reading-lamp', '护眼台灯'],
  [3, 'water-closet', '坐便器'],
  [3, 'cleaning-machine', '清洁机'],
  [3, 'electric_floor_washer', '洗地机'],
  [3, 'laser_tv', '激光电视'],
  [3, 'digital_tv', '电视机 电视'],
  [3, 'kitchen_ventilator', '抽油烟机 油烟机'],
  [3, 'dryer', '烘干机'],
  [3, 'purifier', '空气净化器 净化器'],
  [3, 'coffee-machine', '咖啡机'],
  [3, 'water-purification-unit', '净水器 净水机'],
  [3, 'pressure_cooker', '电压力锅 高压锅'],
  [3, 'dough-mixer', '厨师机 和面机'],
  [3, 'juicer', '榨汁机 料理机'],
  [4, 'depilatory_device', '脱毛器'],
  [4, 'cosmetic_instrument', '美容仪'],
  [4, 'eyelash_curler', '睫毛卷翘器'],
  [4, 'cleansing_instrument', '洁面仪'],
  [4, 'blackhead_instrument', '黑头仪'],
  [4, 'marcel_waver', '美发器'],
  [5, 'carrecorder', '行车记录仪'],
  [5, 'drivingmachine', '行车一体机'],
  [5, 'parkingdistancecontrol', '倒车雷达'],
  [5, 'gpsdvd', 'DVD导航'],
  [5, 'carcomputer', '行车电脑'],
  [5, 'carairpurifier', '车载空气净化器'],
  [5, 'refrigeratorcar', '车载冰箱'],
  [5, 'vehiclepower', '户外电源'],
  [5, 'vehiclecleaner', '车载吸尘器'],
  [5, 'carmp3', '车载影音'],
  [5, 'car_audio', '汽车音响'],
  [5, 'bluetooth', '车载蓝牙'],
  [5, 'wristwatch', 'GPS手表'],
  [5, 'foot_therapy_machine', '足疗机'],
  [5, 'massage_equipment', '按摩器'],
  [5, 'eye_massage_instrument', '眼部按摩仪 护眼仪'],
  [5, 'fascial_gun', '筋膜枪'],
  [5, 'electronic-weigher', '电子秤'],
  [5, 'pedometer', '计步器'],
  [5, 'sit-up-machine', '仰卧起坐机'],
  [5, 'power-plate', '甩脂机'],
  [5, 'treadmill', '跑步机'],
  [5, 'cycling-equipment', '健身车'],
  [5, 'spinning', '动感单车'],
  [5, 'elliptical-trainer', '椭圆机'],
  [5, 'rowing_machines', '划船机'],
  [5, 'home_gym', '综合训练器'],
  [5, 'versaclimber', '攀爬机'],
  [5, 'health-chair', '按摩椅'],
  [8, 'toilet-seat', '智能马桶盖'],
  [8, 'intelligentswitch', '智能开关'],
  [8, 'doorbell', '智能门锁'],
  [8, 'intelligent_robot', '智能机器人'],
  [8, 'intelligentvoiceassistant', '智能音箱'],
  [8, 'intelligentledlamp', '智能灯光'],
  [8, 'smart-camera', '智能摄像机'],
  [8, 'intelligent-sensor', '智能传感器'],
  [8, 'electronic_eye', '智能电子猫眼'],
  [8, 'intelligentsocket', '智能插座'],
  [8, 'curtain', '智能窗帘'],
  [8, 'smart_mattress', '智能床垫'],
  [8, 'intelligent-clothes-hanger', '智能晾衣架'],
  [8, 'mintpass-rubbish', '智能垃圾桶'],
  [8, 'intelligent-water-cup', '智能水杯'],
  [8, 'intelligence-scale', '智能秤'],
  [8, 'shaving_razor', '剃须刀'],
  [8, 'nose_hair_trimmer', '鼻毛修剪器'],
  [8, 'electrical_toothbrush', '电动牙刷 牙刷'],
  [8, 'waterpik', '冲牙器'],
  [8, 'electric_hair_dryer', '电吹风 吹风机 吹风筒'],
  [8, 'plug-board', '排插 插排 插线板'],
];
const chips = {
  rtx5090d: 's11096',
  rtx5080: 's11094',
  rtx5050: 's11095',
  rtx5070ti: 's11069',
  rtx5070: 's11071',
  rtx5060ti: 's11070',
  rtx5060: 's11072',
  rtx4090d: 's11026',
  rtx4090: 's10074',
  rtx4080super: 's11033',
  rtx4080: 's10075',
  rtx4070ti: 's10085',
  rtx4070super: 's11034',
  rtx4070tisuper: 's11035',
  rtx4070: 's10739',
  rtx4060ti: 's10916',
  rtx4060: 's10917',
  rtx3090ti: 's9593',
  rtx3090: 's8469',
  rtx3080ti: 's9043',
  rtx3080: 's8468',
  rtx3070ti: 's9044',
  rtx3070: 's8467',
  rtx3060ti: 's8716',
  rtx3060: 's8802',
  rtx3050: 's9299',
  gtx1660ti: 's8020',
  gtx1660: 's8049',
  gtx1660super: 's8289',
  gtx1650super: 's8291',
  gtx1650: 's8078',
  rx7900xtx: 's10741',
  rx9070: 's11097',
  rx9070xt: 's11098',
  rx9070gre: 's11099',
  rx7900xt: 's10742',
  rx7700xt: 's10942',
  rx7800xt: 's10941',
};
const vendors = {
  apple: '苹果',
  huawei: '华为',
  xiaomi: '小米',
  redmi: '红米',
  honor: '荣耀',
  samsung: '三星',
  realme: '真我',
  oneplus: '一加',
  vivo: 'vivo',
  oppo: 'oppo',
  iqoo: 'iqoo',
  meizu: '魅族',
  sony: '索尼',
  fujifilm: '富士',
  canon: '佳能',
  nikon: '尼康',
  dji: '大疆',
  msi: '微星',
  asus: '华硕',
  colorful: '七彩虹',
  gigabyte: '技嘉',
  zotac: '索泰',
  galaxy: '影驰',
  amd: 'amd',
  intel: '英特尔',
  zhitai: '致态',
  kingston: '金士顿',
  sandisk: '闪迪',
  seagate: '希捷',
  nintendo: '任天堂',
  lenovo: '联想',
  hp: '惠普',
  dell: '戴尔',
  acer: '宏碁',
  microsoft: '微软',
  thinkpad: 'thinkpad',
  logitech: '罗技',
  rapoo: '雷柏',
  razer: '雷蛇',
  edifier: '漫步者',
  bose: 'bose',
  sennheiser: '森海塞尔',
  jbl: 'jbl',
  audioTechnica: '铁三角',
  dyson: '戴森',
  laifen: '徕芬',
  philips: '飞利浦',
  panasonic: '松下',
  midea: '美的',
  haier: '海尔',
  supor: '苏泊尔',
  joyoung: '九阳',
  gree: '格力',
  hisense: '海信',
  tcl: 'tcl',
  aux: '奥克斯',
  dreame: '追觅',
  ecovacs: '科沃斯',
  epson: '爱普生',
  brother: '兄弟',
  tplink: '普联',
};
const subcodes = {
  cell_phone: [
    57,
    {
      huawei: 613,
      apple: 544,
      samsung: 98,
      honor: 50840,
      xiaomi: 34645,
      vivo: 1795,
      oppo: 1673,
      iqoo: 55075,
      redmi: 55731,
      oneplus: 35579,
      realme: 55535,
      meizu: 1434,
    },
  ],
  notebook: [
    16,
    {
      lenovo: 160,
      hp: 223,
      dell: 21,
      huawei: 613,
      asus: 227,
      acer: 218,
      microsoft: 364,
      apple: 544,
      thinkpad: 32108,
      honor: 50840,
      samsung: 98,
      msi: 133,
      redmi: 55731,
      xiaomi: 34645,
    },
  ],
  digital_camera: [15, { canon: 232, nikon: 657, sony: 167, fujifilm: 752 }],
};
const modelPatterns = [
  [/macbook|thinkpad|thinkbook|拯救者|天选|小新pro|magicbook|matebook/, 'notebook'],
  [/ipad|matepad|galaxytab|surfacepro|小新pad/, 'tablepc'],
  [/airpods|freebuds|enco|free[234]|wh1000|wf1000|galaxybuds|森海塞尔|漫步者|索尼耳/, 'microphone'],
  [/applewatch|huaweiwatch|华为watch|小米watch|garmin|佳明/, 'gpswatch'],
  [/switch|任天堂|steamdeck/, 'zsyxj'],
  [/ps[45]|xbox|playstation/, 'game'],
  [
    /iphone|苹果1\d|华为mate|mate\d|华为p\d|pura|nova\d|小米\d|xiaomi\d|redmi|红米|一加|荣耀\d|galaxy|三星s\d|vivo|oppo|iqoo|魅族|realme|pixel/,
    'cell_phone',
  ],
  [/佳能|eos|尼康|富士|fujifilm|索尼[aα]\d|sony[aα]\d|lumix/, 'digital_camera'],
  [/mxmaster|logitechg\d|罗技g\d|g502|蝰蛇/, 'mice'],
  [/rtx\d|gtx\d|rx\d|geforce|radeon|^[345]0[56789]0(?:ti|super)?$/, 'vga'],
  [/酷睿|锐龙|[ri][3579]\d{4}|\d{4}x3d|ryzen|ultra[579]\d/, 'cpu'],
  [/[bz][568]\d0[mpei]?/, 'motherboard'],
  [/ddr[345]/, 'memory'],
  [/tiplus|990pro|致态|铠侠/, 'solid_state_drive'],
  [/supersonic|戴森hd\d/, 'electric_hair_dryer'],
];
function norm(text) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s·()（）,，_./+:-]/g, '');
}
const typeWords = categories
  .flatMap(([cat, id, label]) =>
    label.split(' ').map((key) => ({ key: norm(key), cat, id, type: label.split(' ')[0] })),
  )
  .sort((a, b) => b.key.length - a.key.length);
const brandWords = Object.entries(vendors)
  .flatMap(([id, name]) => [id, name].map((word) => ({ id, key: norm(word) })))
  .sort((a, b) => b.key.length - a.key.length);
function route(query) {
  let q = norm(query)
    .replace(/^苹果(?=1\d)/, 'iphone')
    .replace('华为手机', '华为智能手机');
  if (q.length < 2 || q.length > 100) return;
  let category = typeWords.find((t) => q.includes(t.key));
  if (!category) {
    const guess = modelPatterns.find(([re]) => re.test(q))?.[1];
    category = typeWords.find((t) => t.id === guess);
    if (!category) return;
  } else q = q.replace(category.key, '');
  if (category.id === 'microphone')
    q = q.replace(
      /(?:无线蓝牙|真无线|蓝牙|无线|降噪|入耳式|头戴式)(?=.*(?:enco|freebuds|airpods))|(?<=[0-9])(?:无线蓝牙|真无线|蓝牙|无线|降噪|入耳式|头戴式)$/,
      '',
    );
  const { cat, id, type } = category;
  // A category name in a query is a filter, never proof of a match for other words.
  let brand = brandWords.find((b) => q.includes(b.key));
  if (id === 'cell_phone' && q.includes('galaxy')) brand = { id: 'samsung', key: '' };
  if (brand) q = q.replace(brand.key, '');
  const chip =
    id === 'vga'
      ? Object.keys(chips)
          .sort((a, b) => b.length - a.length)
          .find((c) => q.includes(c) || q === c.replace(/^rtx/, ''))
      : null;
  let maker = brand?.id;
  if (!maker) {
    if (/iphone|ipad|airpods|macbook|applewatch/.test(q)) maker = 'apple';
    else if (/mate|pura|nova\d|freebuds/.test(q)) maker = 'huawei';
    else if (/enco|^free[234]$/.test(q)) maker = 'oppo';
    else if (/switch/.test(q)) maker = 'nintendo';
    else if (/mxmaster|^g502/.test(q)) maker = 'logitech';
    else if (/wf1000|wh1000/.test(q)) maker = 'sony';
  }
  const audioFilters = {
    运动: 's2797',
    游戏: 's2794',
    降噪: 's2796',
    骨传导: 's10171',
    有线: 's10176',
    真无线: 's6685',
    蓝牙: 's6036',
    无线: 's8079',
    无线蓝牙: 's6036',
    头戴: 's5383',
    头戴式: 's5383',
    入耳: 's5384',
    入耳式: 's5384',
    半入耳: 's9365',
    半入耳式: 's9365',
    开放式: 's10175',
  };
  const audio = id === 'microphone' && Object.hasOwn(audioFilters, q) ? audioFilters[q] : null;
  if (audio) q = '';
  const pathForPage = (page) => {
    const sub = subcodes[id],
      brandId = sub?.[1][maker] || 0;
    if (sub && (brandId || (page > 1 && !maker))) {
      return (
        '/' +
        id +
        '_index/subcate' +
        sub[0] +
        '_' +
        brandId +
        '_list_' +
        (page === 1 ? '1' : '1_0_1_2_0_' + page) +
        '.html'
      );
    }
    const group = audio || (chip ? chips[chip] : maker === 'audioTechnica' ? 'audio-technica' : maker);
    return '/' + id + '/' + (group ? group + '/' : '') + (page === 1 ? '' : page + '.html');
  };
  const accept = (title) => {
    const s = norm(title);
    if (
      brand &&
      !s.includes(norm(vendors[brand.id])) &&
      !s.includes(norm(brand.id)) &&
      !(brand.id === 'apple' && /iphone|applewatch|macbook|airpods|ipad/.test(s))
    )
      return false;
    if (/pro(?!max)/.test(q) && s.includes('promax')) return false;
    if (!q) return true;
    if (/^iphone\d{2}/.test(q) && !s.includes(q.match(/^iphone\d{2}/)[0])) return false;
    if (s.includes(q)) return true;
    // Capacity often follows a marketing label, for example iPhone 17 Pro (256GB).
    const capacity = q.match(/^(.*?)(\d{2,4})(g|gb|t|tb)$/);
    if (capacity) return s.includes(capacity[1]) && s.includes(capacity[2] + capacity[3][0]);
    return false;
  };
  return { cat, type, id, pathForPage, accept };
}
async function getPage(path, signal) {
  const url = 'https://detail.zol.com.cn' + path;
  const r = await fetch(url, {
    redirect: 'manual',
    signal,
    headers: { 'user-agent': 'BijiaMiao/1.0 (+comparison search; price reference)' },
  });
  if (!r.ok || Number(r.headers.get('content-length')) > 3000000) {
    await r.body?.cancel();
    return '';
  }
  const bytes = await r.arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > 3000000) return '';
  return /charset=utf-?8/i.test(r.headers.get('content-type') || '')
    ? new TextDecoder().decode(bytes)
    : fromGBK(bytes);
}
export async function searchZol(query, page = 1) {
  const result = { rows: [], hasMore: false };
  const target = route(query);
  if (!target || !Number.isInteger(page) || page < 1 || page > 20) return result;
  try {
    const signal = AbortSignal.timeout(7500);
    const { id, type, cat, pathForPage, accept } = target;
    const path = pathForPage(page);
    const html = await getPage(path, signal);
    if (!html) return result;
    const feed = (path) => ({ type, cat, source: '中关村在线', url: 'https://detail.zol.com.cn' + path });
    const matches = (row) =>
      /^https:\/\/detail\.zol\.com\.cn\/[\w-]+\/index\d+\.shtml$/.test(row.sourceUrl) &&
      accept(row.title + ' ' + row.name);
    let rows = parseZol(html, feed(path), Date.now()).filter(matches);
    if (!rows.length && !signal.aborted) {
      // Price ranges on series pages are not SKU quotes. Verify up to two individual products instead.
      const paths = [];
      for (const card of html.matchAll(/<li[^>]*data-follow-id="p(\d+)"[^>]*>([\s\S]*?)<\/li>/g)) {
        const body = card[2];
        if (!body.includes('href="/series/') || !accept(body.match(/alt="([^"]+)"/)?.[1] || '')) continue;
        const item = '/' + id + '/index' + card[1] + '.shtml';
        if (body.includes('href="' + item + '"') && !paths.includes(item)) paths.push(item);
        if (paths.length >= 2) break;
      }
      const checked = await Promise.allSettled(
        paths.map(async (path) => parseZol(await getPage(path, signal), feed(path), Date.now())),
      );
      rows = checked.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).filter(matches);
    }
    result.rows = [...new Map(rows.map((row) => [row.id, row])).values()];
    result.hasMore =
      page < 20 && result.rows.length > 0 && /class="pagebar"[\s\S]{0,2300}class="next"/.test(html);
  } catch {}
  return result;
}

export const PROVINCES = [
  { id: 'southern', name: 'Southern Province', bg: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800', bgQuery: 'Victoria Falls Zambia' },
  { id: 'copperbelt', name: 'Copperbelt Province', bg: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=800', bgQuery: 'copper mine Zambia' },
  { id: 'lusaka', name: 'Lusaka Province', bg: 'https://images.unsplash.com/photo-1611348586804-61bf6c080437?w=800', bgQuery: 'Lusaka skyline Zambia' },
  { id: 'eastern', name: 'Eastern Province', bg: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800', bgQuery: 'South Luangwa National Park' },
  { id: 'luapula', name: 'Luapula Province', bg: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=800', bgQuery: 'Lake Mweru Zambia' },
  { id: 'northern', name: 'Northern Province', bg: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800', bgQuery: 'Kalambo Falls Zambia' },
  { id: 'northwestern', name: 'North Western Province', bg: 'https://images.unsplash.com/photo-1504026929498-d4e9abd46b52?w=800', bgQuery: 'Zambezi river source' },
  { id: 'muchinga', name: 'Muchinga Province', bg: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800', bgQuery: 'Chishimba Falls Zambia' },
  { id: 'western', name: 'Western Province', bg: 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?w=800', bgQuery: 'Zambezi river Zambia' },
  { id: 'central', name: 'Central Province', bg: 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=800', bgQuery: 'Zambia savanna landscape' },
];

export const PROVINCE_PLACES: Record<string, { id: string; name: string; tagline: string; img: string; }[]> = {
  southern: [
    { id: 'livingstone', name: 'Livingstone', tagline: 'The mighty Victoria Falls', img: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=400' },
    { id: 'choma', name: 'Choma', tagline: 'Wildlife & heritage', img: 'https://images.unsplash.com/photo-1551879400-111a9087cd86?w=400' },
    { id: 'mazabuka', name: 'Mazabuka', tagline: 'History & heritage', img: 'https://images.unsplash.com/photo-1504026929498-d4e9abd46b52?w=400' },
    { id: 'monze', name: 'Monze', tagline: 'Cultural heartland', img: 'https://images.unsplash.com/photo-1573126617899-41f1dffb196c?w=400' },
    { id: 'siavonga', name: 'Siavonga', tagline: 'Lakeside adventures', img: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=400' },
  ],
  copperbelt: [
    { id: 'chingola', name: 'Chingola', tagline: 'Mining heritage', img: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400' },
    { id: 'kitwe', name: 'Kitwe', tagline: 'Copper capital', img: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400' },
    { id: 'ndola', name: 'Ndola', tagline: 'Industrial heart', img: 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=400' },
    { id: 'luanshya', name: 'Luanshya', tagline: 'Garden city', img: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400' },
    { id: 'kalulushi', name: 'Kalulushi', tagline: 'Copper belt town', img: 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?w=400' },
  ],
  lusaka: [
    { id: 'lusaka-city', name: 'Lusaka', tagline: 'Capital city vibes', img: 'https://images.unsplash.com/photo-1611348586804-61bf6c080437?w=400' },
    { id: 'kafue', name: 'Kafue', tagline: 'River town gateway', img: 'https://images.unsplash.com/photo-1504026929498-d4e9abd46b52?w=400' },
    { id: 'chongwe', name: 'Chongwe', tagline: 'Green suburbs', img: 'https://images.unsplash.com/photo-1551879400-111a9087cd86?w=400' },
    { id: 'chilanga', name: 'Chilanga', tagline: 'Heritage & wildlife', img: 'https://images.unsplash.com/photo-1573126617899-41f1dffb196c?w=400' },
    { id: 'lower-zambezi', name: 'Lower Zambezi NP', tagline: 'Wildlife paradise', img: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400' },
  ],
  eastern: [
    { id: 'nyimba', name: 'Nyimba', tagline: 'Eastern gateway', img: 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=400' },
    { id: 'petauke', name: 'Petauke', tagline: 'Rural heartland', img: 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?w=400' },
    { id: 'chipata', name: 'Chipata', tagline: 'Eastern capital', img: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=400' },
    { id: 'lundazi', name: 'Lundazi', tagline: 'Castle town', img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400' },
    { id: 'south-luangwa', name: 'South Luangwa NP', tagline: 'Walking safaris', img: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400' },
  ],
  luapula: [
    { id: 'mansa', name: 'Mansa', tagline: 'Provincial capital', img: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=400' },
    { id: 'samfya', name: 'Samfya', tagline: 'Beach paradise', img: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=400' },
    { id: 'lake-mweru', name: 'Lake Mweru', tagline: 'Freshwater wonder', img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400' },
    { id: 'mununga', name: 'Mununga', tagline: 'Border town charm', img: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400' },
    { id: 'nchelenge', name: 'Nchelenge', tagline: 'Lake shores', img: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=400' },
  ],
  northern: [
    { id: 'kasaba-bay', name: 'Kasaba Bay', tagline: 'Lake Tanganyika gem', img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400' },
    { id: 'kasama', name: 'Kasama', tagline: 'Northern capital', img: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400' },
    { id: 'mbala', name: 'Mbala', tagline: 'Kalambo Falls base', img: 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=400' },
    { id: 'luwingu', name: 'Luwingu', tagline: 'Cool highlands', img: 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?w=400' },
    { id: 'kalambo-falls', name: 'Kalambo Falls', tagline: "Africa's second highest falls", img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400' },
  ],
  northwestern: [
    { id: 'west-luangwa', name: 'West Luangwa NP', tagline: 'Untamed wilderness', img: 'https://images.unsplash.com/photo-1504026929498-d4e9abd46b52?w=400' },
    { id: 'ikelenge', name: 'Ikelenge', tagline: 'Zambezi source', img: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=400' },
    { id: 'solwezi', name: 'Solwezi', tagline: 'Mining boomtown', img: 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400' },
    { id: 'kasempa', name: 'Kasempa', tagline: 'Remote adventure', img: 'https://images.unsplash.com/photo-1573126617899-41f1dffb196c?w=400' },
    { id: 'mufumbwe', name: 'Mufumbwe', tagline: 'Hidden gem', img: 'https://images.unsplash.com/photo-1551879400-111a9087cd86?w=400' },
  ],
  muchinga: [
    { id: 'mpika', name: 'Mpika', tagline: 'Northern gateway', img: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400' },
    { id: 'chinsali', name: 'Chinsali', tagline: 'Cultural heritage', img: 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?w=400' },
    { id: 'south-luangwa-m', name: 'South Luangwa NP', tagline: 'Wildlife haven', img: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400' },
    { id: 'chilonga', name: 'Chilonga', tagline: 'Riverside life', img: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=400' },
    { id: 'chandesi', name: 'Chandesi', tagline: 'Off the beaten path', img: 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=400' },
  ],
  western: [
    { id: 'mongu', name: 'Mongu', tagline: 'Barotse plains', img: 'https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?w=400' },
    { id: 'zambezi-w', name: 'Zambezi', tagline: 'River town', img: 'https://images.unsplash.com/photo-1504026929498-d4e9abd46b52?w=400' },
    { id: 'senanga', name: 'Senanga', tagline: 'Flood plains', img: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?w=400' },
    { id: 'kalabo', name: 'Kalabo', tagline: 'Liuwa plains gateway', img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400' },
    { id: 'kaoma', name: 'Kaoma', tagline: 'Central plains', img: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=400' },
  ],
  central: [
    { id: 'kabwe', name: 'Kabwe', tagline: 'Historical capital', img: 'https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=400' },
    { id: 'chipepo', name: 'Chipepo', tagline: 'Lake Kariba shores', img: 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=400' },
    { id: 'kapiri', name: 'Kapiri Mposhi', tagline: 'Railway junction', img: 'https://images.unsplash.com/photo-1573126617899-41f1dffb196c?w=400' },
    { id: 'chibombo', name: 'Chibombo', tagline: 'Agriculture hub', img: 'https://images.unsplash.com/photo-1551879400-111a9087cd86?w=400' },
    { id: 'mumbwa', name: 'Mumbwa', tagline: 'Kafue gateway', img: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400' },
  ],
};

function normalizedLocationText(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function normalizeProvinceId(value?: string): string {
  if (!value) return "";
  const normalized = normalizedLocationText(value);
  const exact = PROVINCES.find((province) =>
    normalizedLocationText(province.id) === normalized ||
    normalizedLocationText(province.name) === normalized
  );
  if (exact) return exact.id;
  return PROVINCES.find((province) =>
    normalized.includes(normalizedLocationText(province.name)) ||
    normalized.includes(normalizedLocationText(province.id))
  )?.id ?? "";
}

export function normalizePlaceId(value: string | undefined, provinceId?: string): string {
  if (!value || !provinceId) return "";
  const normalized = normalizedLocationText(value);
  const places = PROVINCE_PLACES[provinceId] ?? [];
  const exact = places.find((place) =>
    normalizedLocationText(place.id) === normalized ||
    normalizedLocationText(place.name) === normalized
  );
  if (exact) return exact.id;
  return places.find((place) =>
    normalized.includes(normalizedLocationText(place.name)) ||
    normalized.includes(normalizedLocationText(place.id))
  )?.id ?? "";
}
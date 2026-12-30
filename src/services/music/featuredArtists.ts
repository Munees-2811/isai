import { CatalogArtist, MusicLanguage } from './providers';

interface CuratedArtist {
  id: string;
  name: string;
  role: 'Music Director' | 'Singer' | 'Composer & Singer';
  wikiTitle: string;
}

const CURATED_BY_LANGUAGE: Partial<Record<MusicLanguage, CuratedArtist[]>> = {
  Tamil: [
    { id: 'ar-rahman', name: 'A.R. Rahman', role: 'Music Director', wikiTitle: 'A._R._Rahman' },
    { id: 'ilaiyaraaja', name: 'Ilaiyaraaja', role: 'Music Director', wikiTitle: 'Ilaiyaraaja' },
    { id: 'yuvan-shankar-raja', name: 'Yuvan Shankar Raja', role: 'Music Director', wikiTitle: 'Yuvan_Shankar_Raja' },
    { id: 'anirudh-ravichander', name: 'Anirudh Ravichander', role: 'Music Director', wikiTitle: 'Anirudh_Ravichander' },
    { id: 'harris-jayaraj', name: 'Harris Jayaraj', role: 'Music Director', wikiTitle: 'Harris_Jayaraj' },
    { id: 'santhosh-narayanan', name: 'Santhosh Narayanan', role: 'Music Director', wikiTitle: 'Santhosh_Narayanan' },
    { id: 'gv-prakash', name: 'G.V. Prakash Kumar', role: 'Composer & Singer', wikiTitle: 'G._V._Prakash_Kumar' },
    { id: 'sid-sriram', name: 'Sid Sriram', role: 'Singer', wikiTitle: 'Sid_Sriram' },
    { id: 'vidyasagar', name: 'Vidyasagar', role: 'Music Director', wikiTitle: 'Vidyasagar_(composer)' },
    { id: 'd-imman', name: 'D. Imman', role: 'Music Director', wikiTitle: 'D._Imman' },
    { id: 'deva', name: 'Deva', role: 'Music Director', wikiTitle: 'Deva_(composer)' },
    { id: 'vijay-antony', name: 'Vijay Antony', role: 'Composer & Singer', wikiTitle: 'Vijay_Antony' },
    { id: 'pradeep-kumar', name: 'Pradeep Kumar', role: 'Singer', wikiTitle: 'Pradeep_Kumar_(musician)' },
    { id: 'chinmayi', name: 'Chinmayi', role: 'Singer', wikiTitle: 'Chinmayi' },
    { id: 'dhanush', name: 'Dhanush', role: 'Singer', wikiTitle: 'Dhanush' },
    { id: 'shreya-ghoshal', name: 'Shreya Ghoshal', role: 'Singer', wikiTitle: 'Shreya_Ghoshal' },
  ],
  Telugu: [
    { id: 'dsp', name: 'Devi Sri Prasad', role: 'Music Director', wikiTitle: 'Devi_Sri_Prasad' },
    { id: 'thaman-s', name: 'Thaman S', role: 'Music Director', wikiTitle: 'S._Thaman' },
    { id: 'mm-keeravani', name: 'M.M. Keeravani', role: 'Music Director', wikiTitle: 'M._M._Keeravani' },
    { id: 'sid-sriram-te', name: 'Sid Sriram', role: 'Singer', wikiTitle: 'Sid_Sriram' },
    { id: 'anirudh-te', name: 'Anirudh Ravichander', role: 'Music Director', wikiTitle: 'Anirudh_Ravichander' },
    { id: 'mickey-j-meyer', name: 'Mickey J Meyer', role: 'Music Director', wikiTitle: 'Mickey_J._Meyer' },
  ],
  Malayalam: [
    { id: 'sushin-shyam', name: 'Sushin Shyam', role: 'Music Director', wikiTitle: 'Sushin_Shyam' },
    { id: 'shaan-rahman', name: 'Shaan Rahman', role: 'Music Director', wikiTitle: 'Shaan_Rahman' },
    { id: 'gopi-sundar', name: 'Gopi Sundar', role: 'Music Director', wikiTitle: 'Gopi_Sundar' },
    { id: 'hesham-abdul-wahab', name: 'Hesham Abdul Wahab', role: 'Music Director', wikiTitle: 'Hesham_Abdul_Wahab' },
    { id: 'jakes-bejoy', name: 'Jakes Bejoy', role: 'Music Director', wikiTitle: 'Jakes_Bejoy' },
    { id: 'ks-chithra', name: 'K.S. Chithra', role: 'Singer', wikiTitle: 'K._S._Chithra' },
  ],
  Kannada: [
    { id: 'ravi-basrur', name: 'Ravi Basrur', role: 'Music Director', wikiTitle: 'Ravi_Basrur' },
    { id: 'charan-raj', name: 'Charan Raj', role: 'Music Director', wikiTitle: 'Charan_Raj_(composer)' },
    { id: 'arjun-janya', name: 'Arjun Janya', role: 'Music Director', wikiTitle: 'Arjun_Janya' },
    { id: 'raghu-dixit', name: 'Raghu Dixit', role: 'Composer & Singer', wikiTitle: 'Raghu_Dixit' },
    { id: 'vijay-prakash', name: 'Vijay Prakash', role: 'Singer', wikiTitle: 'Vijay_Prakash' },
  ],
  Hindi: [
    { id: 'ar-rahman-hi', name: 'A.R. Rahman', role: 'Music Director', wikiTitle: 'A._R._Rahman' },
    { id: 'arijit-singh', name: 'Arijit Singh', role: 'Singer', wikiTitle: 'Arijit_Singh' },
    { id: 'pritam', name: 'Pritam', role: 'Music Director', wikiTitle: 'Pritam' },
    { id: 'shreya-ghoshal-hi', name: 'Shreya Ghoshal', role: 'Singer', wikiTitle: 'Shreya_Ghoshal' },
    { id: 'sonu-nigam', name: 'Sonu Nigam', role: 'Singer', wikiTitle: 'Sonu_Nigam' },
    { id: 'amit-trivedi', name: 'Amit Trivedi', role: 'Music Director', wikiTitle: 'Amit_Trivedi' },
  ],
  Punjabi: [
    { id: 'diljit-dosanjh', name: 'Diljit Dosanjh', role: 'Singer', wikiTitle: 'Diljit_Dosanjh' },
    { id: 'karan-aujla', name: 'Karan Aujla', role: 'Singer', wikiTitle: 'Karan_Aujla' },
    { id: 'ap-dhillon', name: 'AP Dhillon', role: 'Singer', wikiTitle: 'AP_Dhillon' },
    { id: 'shubh', name: 'Shubh', role: 'Singer', wikiTitle: 'Shubh_(rapper)' },
    { id: 'guru-randhawa', name: 'Guru Randhawa', role: 'Singer', wikiTitle: 'Guru_Randhawa' },
  ],
  Bengali: [
    { id: 'anupam-roy', name: 'Anupam Roy', role: 'Composer & Singer', wikiTitle: 'Anupam_Roy' },
    { id: 'arijit-singh-bn', name: 'Arijit Singh', role: 'Singer', wikiTitle: 'Arijit_Singh' },
    { id: 'shreya-ghoshal-bn', name: 'Shreya Ghoshal', role: 'Singer', wikiTitle: 'Shreya_Ghoshal' },
    { id: 'rupam-islam', name: 'Rupam Islam', role: 'Singer', wikiTitle: 'Rupam_Islam' },
  ],
};

const portraitCache = new Map<string, string | null>();
const wikiTitleByName = new Map<string, string>();
for (const group of Object.values(CURATED_BY_LANGUAGE)) {
  for (const artist of group ?? []) {
    if (!wikiTitleByName.has(artist.name.toLowerCase())) {
      wikiTitleByName.set(artist.name.toLowerCase(), artist.wikiTitle);
    }
  }
}

async function fetchPortraitForName(name: string): Promise<string | null> {
  const key = name.toLowerCase();
  if (portraitCache.has(key)) return portraitCache.get(key) ?? null;
  const wikiTitle = wikiTitleByName.get(key);
  if (!wikiTitle) return null;
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`
    );
    if (!res.ok) {
      portraitCache.set(key, null);
      return null;
    }
    const json = (await res.json()) as {
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
    };
    const url = json.thumbnail?.source ?? json.originalimage?.source ?? null;
    portraitCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

export async function fetchFeaturedArtistPortraits(
  artists: CatalogArtist[]
): Promise<Record<string, string>> {
  const entries = await Promise.all(
    artists.map(async (artist) => {
      const url = await fetchPortraitForName(artist.name);
      return url ? ([artist.name.toLowerCase(), url] as const) : null;
    })
  );
  const result: Record<string, string> = {};
  for (const entry of entries) {
    if (entry) result[entry[0]] = entry[1];
  }
  return result;
}

export function getFeaturedArtistsForLanguage(language?: MusicLanguage): CatalogArtist[] {
  const list = language
    ? CURATED_BY_LANGUAGE[language] ?? []
    : Object.values(CURATED_BY_LANGUAGE).flat();
  const seen = new Set<string>();
  const unique: CatalogArtist[] = [];
  for (const artist of list) {
    const key = artist.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({
      id: `featured:${artist.id}`,
      provider: 'audius' as const,
      providerId: artist.id,
      name: artist.name,
      genres: [artist.role],
    });
  }
  return unique;
}

export function getMusicDirectorsForLanguage(language?: MusicLanguage): CatalogArtist[] {
  return getFeaturedArtistsForLanguage(language).filter((artist) =>
    artist.genres.includes('Music Director'),
  );
}

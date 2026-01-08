
export interface Message {
  id: string;
  role: 'user' | 'model' | 'system';
  content: string;
  osContent?: string;
  timestamp: number;
  mode?: 'online' | 'offline' | 'theater' | 'interact';
  scenarioId?: string;
  isRecalled?: boolean;
  originalContent?: string;
  quote?: { id: string; content: string; name: string; };
  isHidden?: boolean;
  // New fields for rich media types
  msgType?: 'text' | 'voice' | 'image' | 'transfer' | 'location' | 'video_call' | 'gossip' | 'nudge' | 'narrator';
  meta?: any; // Stores duration, amount, url, etc.
}

export interface MemoryCard {
  id: string;
  location?: string;
  event: string;
  status?: string;
  content: string;
  timestamp: number;
  selected?: boolean;
}

export interface DiaryEntry {
  id: string;
  timestamp: number;
  title: string;
  weather: string;
  mood: string;
  content: string;
  isExpanded?: boolean;
}

export interface PeekReaction {
  charId: string;
  charName: string;
  charAvatar: string;
  comment: string;
  timestamp: number;
}

export interface UserDiaryEntry {
  id: string;
  timestamp: number;
  title: string;
  content: string;
  weather: string;
  mood: string;
  peeks: PeekReaction[];
  isExpanded?: boolean;
}

export interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  timestamp: number;
  isAi?: boolean;
}

export interface Moment {
  id: string;
  authorId: string;
  content: string;
  images?: string[];
  timestamp: number;
  likes: string[];
  comments: Comment[];
  visibleTo?: string[];
}

export interface FurnaceConfig {
  autoEnabled: boolean;
  autoThreshold: number;
  autoScope: number;
  manualScope: number;
}

export interface OfflineConfig {
  systemPrompt: string;
  style: string;
  wordCount: number;
  bgUrl?: string;
  indicatorColor?: string;
  // New Visual Settings
  customFontSize?: number;
  customFontColor?: string;
  visualStyle?: 'paper' | 'cinematic'; // New: Visual Style Toggle
}

export interface Scenario {
  id: string;
  title: string;
  description: string;
  systemPrompt: string;
  isConnected: boolean;
  wallpaper?: string;
  contextMemory?: string;
  messages?: Message[];
  // New: Interface Mode for Scenario
  modeStyle?: 'novel' | 'chat'; 
  customFontSize?: number; // For Novel Mode
  customFontColor?: string; // For Novel Mode
  visualStyle?: 'paper' | 'cinematic'; // New: Visual Style Toggle
}

export interface StyleConfig {
  onlineUser: string;
  onlineModel: string;
  offlineUser: string;
  offlineModel: string;
}

export interface StylePreset {
    id: string;
    name: string;
    css: string;
}

export interface GlobalPersona {
  name: string;
  avatar: string;
  description: string;
  momentWallpaper?: string; // New: Custom wallpaper for Moments header
  diaries: UserDiaryEntry[];
  moments: Moment[];
}

export interface WorldBook {
    id: string;
    title: string;
    content: string;
    tags?: string[];
    position?: 'front' | 'back'; // New: Context injection position
}

// --- Novel Reader Types ---
export interface NovelBookmark {
    chunkIndex: number;
    lineIndex: number; // The paragraph index within the chunk
    textSnippet: string; // Used to double check
    timestamp: number;
}

export interface Novel {
    id: string;
    title: string;
    content: string; // Note: Large content might hit storage limits
    progress: number; // 0-100 percentage
    currentPage: number; // For pagination within a chunk
    currentChunkIndex?: number; // New: Track which 5000-char chunk we are reading
    theme?: string;
    fontSize?: number;
    lastRead: number;
    companionId?: string; // New: Selected Shimeji Companion ID
    bookmark?: NovelBookmark; // New: Manual Save Point (Star)
}

export interface InteractConfig {
    novels: Novel[];
}

export interface Character {
  id: string;
  name: string;
  remark: string;
  avatar: string;
  description: string;
  personality: string;
  systemPrompt: string;
  osSystemPrompt?: string;
  showOS?: boolean;
  enableNarrator?: boolean; // New Flag for Narrator Mode
  useLocalPersona: boolean;
  userMaskName: string;
  userMaskAvatar?: string;
  userMaskDescription?: string;
  realTimeMode: boolean;
  chatBackground?: string;
  chatFontSize?: number; 
  styleConfig?: StyleConfig;
  customFullCss?: string; // New: Full Custom CSS Block
  chatMode?: 'wechat' | 'whatsapp'; // Control logic preset
  contextMemory: string;
  historyCount: number;
  furnaceConfig: FurnaceConfig;
  offlineConfig: OfflineConfig;
  scenarios?: Scenario[];
  memories: MemoryCard[];
  messages: Message[];
  diaries: DiaryEntry[];
  diaryStyle?: string; 
  moments: Moment[]; 
  autoPostMoments: boolean; 
  isPinned?: boolean;
  unread?: number;
  renderMessageLimit?: number;
  worldBookIds?: string[]; // IDs of linked world books
}

export interface Widget {
  id: string;
  image: string;
}

export interface PolaroidConfig {
    image: string;
    text: string;
}

export interface HomeConfig {
    banner: string;
    albumImages: string[]; // Expect 3 images
    statusText: string;
    signature: string;
    polaroid: PolaroidConfig;
}

export interface AppSettings {
  apiUrl: string;
  apiKey: string;
  model: string;
  wallpaper: string;
  fullScreenMode: boolean;
  customFont?: string;
  immersiveFontSize?: number;
  widgets?: Widget[];
  homeConfig?: HomeConfig;
  availableModels: string[];
  globalPersona: GlobalPersona;
  stylePresets?: StylePreset[]; // Global list of saved presets
  interactConfig?: InteractConfig; // New: Interaction App Settings
  activeGlobalShimejiId?: string; // New: ID of the global desk pet
}

export interface BackupData {
  version: number;
  type?: 'small_phone_backup';
  timestamp: number;
  settings: AppSettings;
  characters: Character[];
  worldBooks?: WorldBook[];
}

export enum AppRoute {
  HOME = 'HOME',
  WECHAT = 'WECHAT',
  SETTINGS = 'SETTINGS',
  DIARY = 'DIARY',
  WORLDBOOK = 'WORLDBOOK',
  INTERACT = 'INTERACT', // New
  READING = 'READING',   // New
}

export enum WeChatTab {
  CHATS = 'CHATS',
  CONTACTS = 'CONTACTS',
  MOMENTS = 'MOMENTS',
  ME = 'ME',
}

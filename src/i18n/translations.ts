import { AppLanguage } from '../types/media';

export const TRANSLATIONS = {
  en: {
    // Brand
    'brand.name': 'NovaPlayer',
    'brand.tagline': 'Play Everything',

    // Navigation
    'nav.home': 'Home',
    'nav.movies': 'Movies',
    'nav.series': 'Series',
    'nav.musicVideos': 'Music Videos',
    'nav.favorites': 'Favorites',
    'nav.watchLater': 'Watch Later',
    'nav.playlists': 'Playlists',
    'nav.mediaLibrary': 'Media Library',
    'nav.library': 'Library',
    'nav.search': 'Search',
    'nav.settings': 'Settings',
    'nav.back': 'Back',
    'nav.collapseSidebar': 'Collapse sidebar',
    'nav.expandSidebar': 'Expand sidebar',

    // Window Modes
    'window.compactSquare': 'Square / Compact Mini Mode',
    'window.standard': 'Full Size (Standard Windowed)',
    'window.borderless': 'Borderless Fullscreen',
    'window.exitFullscreen': 'Exit Fullscreen',
    'window.expandFullSize': 'Expand to Full Size (2)',
    'window.minimize': 'Minimize',
    'window.close': 'Close',

    // User Profile
    'profile.guest': 'Guest',
    'profile.editTitle': 'Your Profile',
    'profile.editSubtitle': 'Personalize your local NovaPlayer identity and view watch stats.',
    'profile.displayName': 'Display Name',
    'profile.uploadPhoto': 'Upload Photo',
    'profile.processing': 'Processing...',
    'profile.useMonogram': 'Use Monogram',
    'profile.savedLocally': 'Saved locally on this device. Automatically compressed for fast startup.',
    'profile.monogramThemes': 'Monogram Themes',
    'profile.totalWatchTime': 'Total Watch Time',
    'profile.completedTitles': 'Completed Titles',
    'profile.inLibrary': 'in library',
    'profile.save': 'Save Profile',
    'profile.cancel': 'Cancel',
    'profile.watchedSuffix': 'watched',
    'profile.hrsSuffix': 'hrs',

    // Home & Empty State
    'home.emptyTitle': 'Your Cinema Library Is Ready',
    'home.emptyDesc':
      'Add your local movies, series folders, or music videos to start watching immediately. NovaPlayer reads metadata and builds cinematic posters offline without ever modifying your files.',
    'home.importAs': 'Import as:',
    'home.autoDetect': 'Auto-Detect',
    'home.addFiles': 'Add Movie / Video Files',
    'home.addFolder': 'Add Folder',
    'home.importing': 'Importing...',
    'home.dropHint':
      'Drag and drop MP4, MKV, WebM, MOV, AVI, or audio files anywhere in NovaPlayer.',
    'home.continueWatching': 'Continue Watching',
    'home.recentlyAdded': 'Recently Added',
    'home.favorites': 'Favorites',
    'home.play': 'Play',
    'home.playNow': 'Play Now',
    'home.resume': 'Resume',
    'home.addToMyList': 'Add to My List',
    'home.inMyList': 'In My List',
    'home.moreInfo': 'More Info',

    // Mini Player & Cinema Player
    'player.readyToPlay': 'Ready to Play',
    'player.addLocalPrompt': 'Add local video or audio files',
    'player.addMedia': 'Add Media',
    'player.openLocalFile': 'Open Local File',
    'player.miniPlayer': 'Mini Player',
    'player.subtitles': 'Subtitles',
    'player.audio': 'Audio',
    'player.queue': 'Up Next Queue',
    'player.emptyQueue': 'Queue is empty. Import and play local media to build your queue.',
    'player.fullscreen': 'Fullscreen',

    // Library, Series, Movies, Search
    'library.filterPlaceholder': 'Filter...',
    'library.addEpisodes': 'Add Episodes',
    'library.addSeriesFolder': 'Add Series Folder',
    'library.moveToMovies': 'Move to Movies',
    'library.moveToSeries': 'Move to Series',
    'library.season': 'Season',
    'library.seasons': 'Seasons',
    'library.episode': 'Episode',
    'library.episodes': 'Episodes',
    'library.show': 'show',
    'library.shows': 'shows',
    'library.seriesSubtitle': 'Grouped cleanly by Series Name, Season, and Episode order.',
    'library.moviesSubtitle': 'Standalone films and cinema videos from your local library.',
    'library.noMovies': 'No movies added yet. Import video files to build your Movies collection.',
    'library.noSeries':
      'No series added yet. Import episodes (e.g. Show.S01E01.mp4) or a series folder.',
    'library.noMusicVideos': 'No music videos or audio tracks in your library yet.',
    'library.noFavorites': 'No favorite items yet. Click the heart icon on any title to save it here.',
    'library.noWatchLater': 'Your Watch Later list is empty.',
    'library.posterStudio': 'Poster Studio',
    'library.genres': 'Genres',
    'library.category': 'Category',
    'library.source': 'Source',
    'library.videoStream': 'Video Stream',
    'library.audioMaster': 'Audio Master',
    'library.favorite': 'Favorite',
    'library.favorited': 'Favorited',
    'library.dropTitle': 'Drop Media to Import',
    'library.dropDesc':
      'Release video or audio files to extract metadata and add them to your NovaPlayer Library.',

    // Minimalist Settings
    'settings.title': 'Settings',
    'settings.subtitle': 'Clean, persistent preferences synced automatically on this device.',
    'settings.resetDefaults': 'Reset Defaults',
    'settings.tab.general': 'General',
    'settings.tab.performance': 'Performance',
    'settings.tab.playback': 'Playback',
    'settings.tab.subtitles': 'Subtitles',
    'settings.tab.audio': 'Audio',
    'settings.tab.artwork': 'Artwork',
    'settings.tab.shortcuts': 'Shortcuts',

    // Settings: General
    'settings.general.appearanceTitle': 'Language & Interface',
    'settings.general.language': 'Interface Language',
    'settings.general.languageDesc': 'Switch between English and Persian (فارسی) with automatic RTL layout.',
    'settings.general.theme': 'Canvas Depth',
    'settings.general.accentTheme': 'Accent Color Theme',
    'settings.general.accentThemeDesc': 'Switch the cinematic accent palette across sidebar, player, and highlights.',
    'settings.general.startupView': 'Startup View',
    'settings.general.windowMode': 'Window Size Mode',
    'settings.general.windowModeDesc': 'Switch instantly with keys 1, 2, or 3.',

    // Curated Accent Themes
    'theme.novaPurple': 'Nova Purple',
    'theme.crimsonRed': 'Crimson Red',
    'theme.emeraldGreen': 'Emerald Green',
    'theme.sapphireBlue': 'Sapphire Blue',
    'theme.oceanTeal': 'Ocean Teal',
    'theme.cinematicGold': 'Cinematic Gold',
    'theme.velvetRose': 'Velvet Rose',

    // Settings: Performance
    'settings.perf.title': 'Adaptive Performance',
    'settings.perf.profile': 'Performance Profile',
    'settings.perf.profileDesc': 'Automatically adapts effects and decoding to your hardware.',
    'settings.perf.visualEffects': 'Visual Effects',
    'settings.perf.visualEffectsDesc': 'Control glass blur, glow shadows, and motion.',
    'settings.perf.hwDecoding': 'Hardware Decoding',
    'settings.perf.ambientGlow': 'Ambient Accent Glow',
    'settings.perf.ambientGlowDesc': 'Subtle cinematic lighting in sidebar and dock.',
    'settings.perf.cacheLimit': 'Cache Limit',
    'settings.perf.concurrency': 'Background Workers',
    'settings.perf.detectedSystem': 'Detected Hardware',

    // Settings: Playback
    'settings.playback.title': 'Playback Preferences',
    'settings.playback.defaultSpeed': 'Default Speed',
    'settings.playback.aspectRatio': 'Default Aspect Ratio',
    'settings.playback.resume': 'Resume Playback',
    'settings.playback.resumeDesc': 'Continue from your last saved timestamp.',
    'settings.playback.autoPlayNext': 'Auto-Play Next',
    'settings.playback.autoPlayNextDesc': 'Advance smoothly to the next episode or queued file.',
    'settings.playback.hdrPassthrough': 'HDR Passthrough',
    'settings.playback.hdrPassthroughDesc': 'Preserve HDR10 and Dolby Vision metadata when supported.',

    // Settings: Subtitles
    'settings.subtitles.title': 'Subtitles & Persian RTL',
    'settings.subtitles.defaultLang': 'Preferred Language',
    'settings.subtitles.font': 'Subtitle Font',
    'settings.subtitles.size': 'Font Size',
    'settings.subtitles.color': 'Text Color',
    'settings.subtitles.outline': 'Background & Edge',
    'settings.subtitles.position': 'Vertical Position',
    'settings.subtitles.delay': 'Sync Delay',
    'settings.subtitles.rtl': 'RTL Shaping Optimization',
    'settings.subtitles.rtlDesc': 'Automatic right-to-left punctuation and ligatures for Persian & Arabic.',

    // Settings: Audio
    'settings.audio.title': 'Audio Engine',
    'settings.audio.boost': 'Volume Boost',
    'settings.audio.delay': 'Audio Sync Delay',
    'settings.audio.atmos': 'Dolby Atmos / Spatial Output',
    'settings.audio.atmosDesc': 'Pass spatial surround streams through when available.',

    // Settings: Artwork
    'settings.artwork.title': 'Smart Poster Engine',
    'settings.artwork.autoGen': 'Automatic Poster Generation',
    'settings.artwork.autoGenDesc': 'Extract the sharpest real frame offline when importing videos.',
    'settings.artwork.defaultStyle': 'Default Poster Style',
    'settings.artwork.quality': 'Frame Extraction Quality',
    'settings.artwork.cache': 'Local Poster Cache',
    'settings.artwork.clearCache': 'Clear Cache',

    // Settings: Shortcuts
    'settings.shortcuts.title': 'Keyboard Shortcuts',
    'settings.shortcuts.hint': 'Click any key binding and press a new key to remap. Press Esc to cancel.',
    'settings.shortcuts.resetKeys': 'Reset Keys',
    'settings.shortcuts.pressKey': 'Press key...',

    // Settings: Developer / Export (Web Preview Only)
    'settings.export.title': 'Developer / Export',
    'settings.export.badge': 'Web Preview Only',
    'settings.export.desc':
      'Download the complete Tauri 2 Windows Installer project (NSIS .exe & .msi setup, Start Menu/Desktop shortcuts, Windows file associations, and official NovaPlayer icon). Hidden automatically in the installed Windows app.',
    'settings.export.button': 'Download Windows Installer Project (.zip)',
    'settings.export.building': 'Packaging Windows Installer Project...',
    'home.exportFullZip': 'Download Full Project (.zip)',
    'home.exportFullZipBuilding': 'Building Full Project (.zip)...',
    'home.exportFullZipTooltip':
      'Download complete ready-to-build repository (package.json, src/, src-tauri/, and GitHub Actions workflow)',
  },

  fa: {
    // Brand
    'brand.name': 'NovaPlayer',
    'brand.tagline': 'پخش همه‌چیز',

    // Navigation
    'nav.home': 'خانه',
    'nav.movies': 'فیلم‌ها',
    'nav.series': 'سریال‌ها',
    'nav.musicVideos': 'موزیک‌ویدیوها',
    'nav.favorites': 'علاقه‌مندی‌ها',
    'nav.watchLater': 'تماشا در آینده',
    'nav.playlists': 'لیست‌های پخش',
    'nav.mediaLibrary': 'کتابخانه رسانه',
    'nav.library': 'کتابخانه',
    'nav.search': 'جستجو',
    'nav.settings': 'تنظیمات',
    'nav.back': 'بازگشت',
    'nav.collapseSidebar': 'جمع‌کردن منوی کناری',
    'nav.expandSidebar': 'بازکردن منوی کناری',

    // Window Modes
    'window.compactSquare': 'حالت مربعی کوچک',
    'window.standard': 'اندازه کامل پنجره',
    'window.borderless': 'تمام‌صفحه بدون حاشیه',
    'window.exitFullscreen': 'خروج از تمام‌صفحه',
    'window.expandFullSize': 'بازگشت به پنجره کامل (2)',
    'window.minimize': 'کوچک‌سازی',
    'window.close': 'بستن',

    // User Profile
    'profile.guest': 'مهمان',
    'profile.editTitle': 'پروفایل شما',
    'profile.editSubtitle': 'نام، تصویر پروفایل و آمار تماشای خود را مدیریت کنید.',
    'profile.displayName': 'نام نمایشی',
    'profile.uploadPhoto': 'بارگذاری تصویر',
    'profile.processing': 'در حال پردازش...',
    'profile.useMonogram': 'استفاده از مونوگرام',
    'profile.savedLocally': 'به‌صورت محلی روی دستگاه ذخیره و بهینه‌سازی می‌شود.',
    'profile.monogramThemes': 'طرح‌های مونوگرام',
    'profile.totalWatchTime': 'مجموع زمان تماشا',
    'profile.completedTitles': 'عناوین تکمیل‌شده',
    'profile.inLibrary': 'در کتابخانه',
    'profile.save': 'ذخیره پروفایل',
    'profile.cancel': 'انصراف',
    'profile.watchedSuffix': 'تماشا شده',
    'profile.hrsSuffix': 'ساعت',

    // Home & Empty State
    'home.emptyTitle': 'کتابخانه سینمایی شما آماده است',
    'home.emptyDesc':
      'فیلم‌ها، پوشه سریال‌ها یا فایل‌های صوتی خود را اضافه کنید تا بلافاصله پخش شوند. نواپلیر اطلاعات فایل و پوسترهای سینمایی را به‌صورت آفلاین و بدون تغییر در فایل‌های اصلی می‌سازد.',
    'home.importAs': 'افزودن به‌عنوان:',
    'home.autoDetect': 'تشخیص خودکار',
    'home.addFiles': 'افزودن فیلم / فایل ویدیویی',
    'home.addFolder': 'افزودن پوشه',
    'home.importing': 'در حال افزودن...',
    'home.dropHint':
      'فایل‌های MP4، MKV، WebM، MOV، AVI یا صوتی را در هر جای برنامه رها کنید.',
    'home.continueWatching': 'ادامه تماشا',
    'home.recentlyAdded': 'تازه اضافه‌شده',
    'home.favorites': 'علاقه‌مندی‌ها',
    'home.play': 'پخش',
    'home.playNow': 'پخش کن',
    'home.resume': 'ادامه پخش',
    'home.addToMyList': 'افزودن به لیست من',
    'home.inMyList': 'در لیست من',
    'home.moreInfo': 'اطلاعات بیشتر',

    // Mini Player & Cinema Player
    'player.readyToPlay': 'آماده پخش',
    'player.addLocalPrompt': 'فایل ویدیویی یا صوتی اضافه کنید',
    'player.addMedia': 'افزودن رسانه',
    'player.openLocalFile': 'باز کردن فایل',
    'player.miniPlayer': 'پخش‌کننده کوچک',
    'player.subtitles': 'زیرنویس',
    'player.audio': 'صدا',
    'player.queue': 'صف پخش',
    'player.emptyQueue': 'صف پخش خالی است. برای ساخت صف، رسانه‌ای را پخش کنید.',
    'player.fullscreen': 'تمام‌صفحه',

    // Library, Series, Movies, Search
    'library.filterPlaceholder': 'فیلتر...',
    'library.addEpisodes': 'افزودن قسمت‌ها',
    'library.addSeriesFolder': 'افزودن پوشه سریال',
    'library.moveToMovies': 'انتقال به فیلم‌ها',
    'library.moveToSeries': 'انتقال به سریال‌ها',
    'library.season': 'فصل',
    'library.seasons': 'فصل',
    'library.episode': 'قسمت',
    'library.episodes': 'قسمت',
    'library.show': 'سریال',
    'library.shows': 'سریال',
    'library.seriesSubtitle': 'دسته‌بندی منظم بر اساس نام سریال، فصل و شماره قسمت.',
    'library.moviesSubtitle': 'فیلم‌های مستقل و ویدیوهای سینمایی کتابخانه محلی شما.',
    'library.noMovies': 'هنوز فیلمی اضافه نشده است. فایل‌های ویدیویی خود را وارد کنید.',
    'library.noSeries':
      'هنوز سریالی اضافه نشده است. قسمت‌ها (مانند Show.S01E01.mp4) یا پوشه سریال را اضافه کنید.',
    'library.noMusicVideos': 'هنوز موزیک‌ویدیو یا فایل صوتی در کتابخانه وجود ندارد.',
    'library.noFavorites': 'هنوز موردی به علاقه‌مندی‌ها اضافه نشده است.',
    'library.noWatchLater': 'لیست تماشا در آینده خالی است.',
    'library.posterStudio': 'استودیو پوستر',
    'library.genres': 'ژانرها',
    'library.category': 'دسته‌بندی',
    'library.source': 'منبع',
    'library.videoStream': 'جریان ویدیو',
    'library.audioMaster': 'صدای اصلی',
    'library.favorite': 'علاقه‌مندی',
    'library.favorited': 'محبوب شده',
    'library.dropTitle': 'فایل‌ها را اینجا رها کنید',
    'library.dropDesc':
      'برای استخراج خودکار اطلاعات و افزودن به کتابخانه نواپلیر، فایل‌ها را رها کنید.',

    // Minimalist Settings
    'settings.title': 'تنظیمات',
    'settings.subtitle': 'تنظیمات ساده و ماندگار با ذخیره خودکار روی این دستگاه.',
    'settings.resetDefaults': 'بازنشانی پیش‌فرض',
    'settings.tab.general': 'عمومی',
    'settings.tab.performance': 'عملکرد',
    'settings.tab.playback': 'پخش',
    'settings.tab.subtitles': 'زیرنویس',
    'settings.tab.audio': 'صدا',
    'settings.tab.artwork': 'پوستر',
    'settings.tab.shortcuts': 'میانبرها',

    // Settings: General
    'settings.general.appearanceTitle': 'زبان و ظاهر برنامه',
    'settings.general.language': 'زبان رابط کاربری',
    'settings.general.languageDesc': 'تغییر بین انگلیسی و فارسی همراه با چیدمان خودکار راست‌به‌چپ.',
    'settings.general.theme': 'عمق پس‌زمینه',
    'settings.general.accentTheme': 'رنگ اصلی تم',
    'settings.general.accentThemeDesc': 'تغییر رنگ سینمایی برنامه در منوی کناری، پخش‌کننده و دکمه‌های فعال.',
    'settings.general.startupView': 'صفحه شروع',
    'settings.general.windowMode': 'حالت اندازه پنجره',
    'settings.general.windowModeDesc': 'تغییر سریع با کلیدهای 1، 2 یا 3.',

    // Curated Accent Themes
    'theme.novaPurple': 'بنفش اصلی',
    'theme.crimsonRed': 'قرمز سینمایی',
    'theme.emeraldGreen': 'سبز زمردی',
    'theme.sapphireBlue': 'آبی یاقوتی',
    'theme.oceanTeal': 'سبزآبی اقیانوسی',
    'theme.cinematicGold': 'طلایی کهربایی',
    'theme.velvetRose': 'سرخابی رز',

    // Settings: Performance
    'settings.perf.title': 'عملکرد تطبیقی',
    'settings.perf.profile': 'پروفایل عملکرد',
    'settings.perf.profileDesc': 'تنظیم خودکار جلوه‌ها و رمزگشایی متناسب با سخت‌افزار سیستم.',
    'settings.perf.visualEffects': 'جلوه‌های بصری',
    'settings.perf.visualEffectsDesc': 'کنترل شفافیت شیشه‌ای، سایه‌ها و انیمیشن‌ها.',
    'settings.perf.hwDecoding': 'رمزگشایی سخت‌افزاری',
    'settings.perf.ambientGlow': 'نورپردازی رنگی پس‌زمینه',
    'settings.perf.ambientGlowDesc': 'درخشش ملایم سینمایی در منوی کناری و نوار پخش.',
    'settings.perf.cacheLimit': 'محدودیت حافظه کش',
    'settings.perf.concurrency': 'پردازش‌های هم‌زمان',
    'settings.perf.detectedSystem': 'سخت‌افزار شناسایی‌شده',

    // Settings: Playback
    'settings.playback.title': 'تنظیمات پخش',
    'settings.playback.defaultSpeed': 'سرعت پیش‌فرض',
    'settings.playback.aspectRatio': 'نسبت تصویر پیش‌فرض',
    'settings.playback.resume': 'ادامه از آخرین لحظه',
    'settings.playback.resumeDesc': 'شروع مجدد ویدیو از آخرین زمان تماشاشده.',
    'settings.playback.autoPlayNext': 'پخش خودکار مورد بعدی',
    'settings.playback.autoPlayNextDesc': 'انتقال خودکار به قسمت یا فایل بعدی صف.',
    'settings.playback.hdrPassthrough': 'عبور مستقیم HDR',
    'settings.playback.hdrPassthroughDesc': 'حفظ اطلاعات HDR10 و Dolby Vision در نمایشگرهای سازگار.',

    // Settings: Subtitles
    'settings.subtitles.title': 'زیرنویس و راست‌به‌چپ فارسی',
    'settings.subtitles.defaultLang': 'زبان ترجیحی زیرنویس',
    'settings.subtitles.font': 'فونت زیرنویس',
    'settings.subtitles.size': 'اندازه فونت',
    'settings.subtitles.color': 'رنگ متن',
    'settings.subtitles.outline': 'حاشیه و پس‌زمینه',
    'settings.subtitles.position': 'موقعیت عمودی',
    'settings.subtitles.delay': 'تنظیم تأخیر زیرنویس',
    'settings.subtitles.rtl': 'بهینه‌سازی راست‌به‌چپ (RTL)',
    'settings.subtitles.rtlDesc': 'نمایش صحیح علائم نگارشی و حروف فارسی و عربی.',

    // Settings: Audio
    'settings.audio.title': 'موتور صدا',
    'settings.audio.boost': 'تقویت صدا',
    'settings.audio.delay': 'تأخیر همگام‌سازی صدا',
    'settings.audio.atmos': 'خروجی فراگیر دالبی اتموس',
    'settings.audio.atmosDesc': 'انتقال مستقیم صدای چندکاناله و فضایی در صورت پشتیبانی.',

    // Settings: Artwork
    'settings.artwork.title': 'موتور هوشمند پوستر',
    'settings.artwork.autoGen': 'ساخت خودکار پوستر',
    'settings.artwork.autoGenDesc': 'استخراج بهترین فریم واقعی فیلم به‌صورت آفلاین هنگام افزودن.',
    'settings.artwork.defaultStyle': 'سبک پیش‌فرض پوستر',
    'settings.artwork.quality': 'کیفیت استخراج فریم',
    'settings.artwork.cache': 'حافظه کش پوسترها',
    'settings.artwork.clearCache': 'پاک‌سازی کش',

    // Settings: Shortcuts
    'settings.shortcuts.title': 'میانبرهای صفحه‌کلید',
    'settings.shortcuts.hint': 'روی هر کلید کلیک کنید و کلید جدید را فشار دهید. کلید Esc برای لغو.',
    'settings.shortcuts.resetKeys': 'بازنشانی کلیدها',
    'settings.shortcuts.pressKey': 'کلید را بزنید...',

    // Settings: Developer / Export (Web Preview Only)
    'settings.export.title': 'توسعه‌دهنده / خروجی',
    'settings.export.badge': 'فقط در پیش‌نمایش وب',
    'settings.export.desc':
      'دانلود کامل پروژه نصاب ویندوز Tauri 2 (نصاب NSIS .exe و .msi، میانبر منوی استارت و دسکتاپ، ثبت Open with NovaPlayer و آیکون رسمی برنامه). در نسخه نصب‌شده ویندوز به‌صورت خودکار مخفی می‌شود.',
    'settings.export.button': 'دانلود پروژه نصاب ویندوز (.zip)',
    'settings.export.building': 'در حال آماده‌سازی فایل زیپ...',
    'home.exportFullZip': 'دانلود کل پروژه (.zip)',
    'home.exportFullZipBuilding': 'در حال ساخت فایل پروژه (.zip)...',
    'home.exportFullZipTooltip':
      'دانلود کامل مخزن آماده ساخت (package.json، پوشه src، src-tauri و ورک‌فلو گیت‌هاب اکشنز)',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

export function normalizeAppLanguage(raw: unknown): AppLanguage {
  if (raw === 'fa' || raw === 'Persian (فارسی)' || raw === 'Persian') {
    return 'fa';
  }
  return 'en';
}

export function getDirectionForLanguage(lang: AppLanguage): 'ltr' | 'rtl' {
  return lang === 'fa' ? 'rtl' : 'ltr';
}

export function translate(lang: AppLanguage, key: TranslationKey): string {
  const dict = TRANSLATIONS[lang] ?? TRANSLATIONS.en;
  return dict[key] ?? TRANSLATIONS.en[key] ?? key;
}

export function formatLocalizedWatchTime(totalWatchSeconds: number, lang: AppLanguage): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalWatchSeconds) ? totalWatchSeconds : 0));
  if (lang === 'fa') {
    if (safe < 3600) {
      const mins = Math.floor(safe / 60);
      return `0 ساعت و ${mins} دقیقه تماشا شده`;
    }
    const hours = (safe / 3600).toFixed(1);
    return `${hours} ساعت تماشا شده`;
  }
  if (safe < 3600) {
    const mins = Math.floor(safe / 60);
    return `0h ${mins}m watched`;
  }
  const hours = (safe / 3600).toFixed(1);
  return `${hours} hrs watched`;
}

import { lazy, startTransition, Suspense, useEffect, type CSSProperties, type Dispatch, type SetStateAction } from 'react';
import type { useAIConfig } from '../../hooks/useAIConfig';
import type { useAppNavigation } from '../../hooks/useAppNavigation';
import type { useAudioSession } from '../../hooks/useAudioSession';
import type { useBackupRestore } from '../../hooks/useBackupRestore';
import type { DeviceSyncApi } from '../../hooks/useDeviceSync';
import type { useFeedEngine } from '../../hooks/useFeedEngine';
import { resolveFeedDensity } from '../../lib/storage/preferences';
import type { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import type { useNativeBridges } from '../../hooks/useNativeBridges';
import type { useNotifications } from '../../hooks/useNotifications';
import type { useOfflinePack } from '../../hooks/useOfflinePack';
import type { usePersonalizationState } from '../../hooks/usePersonalizationState';
import type { usePreferences } from '../../hooks/usePreferences';
import type { useReaderSettings } from '../../hooks/useReaderSettings';
import type { useSources } from '../../hooks/useSources';
import type { useUserCollections } from '../../hooks/useUserCollections';
import { clearAIResults } from '../../lib/ai/aiCache';
import type { AndroidAutoSettings } from '../../lib/audio/androidAuto';
import { mergeImportedSources } from '../../lib/feeds/catalog';
import { distinctArticles, type HomeStory } from '../../lib/feeds/newsFeed';
import { useI18n } from '../../lib/i18n/i18n';
import type { ContentFormat, UserRegion } from '../../lib/i18n/regionFormat';
import { normalizeProfile } from '../../lib/search/personalization';
import type { AppPreferences } from '../../lib/storage/preferences';
import type { AppLanguage, NewsArticle, NewsCategory } from '../../types/news';
import { ErrorBoundary } from './ErrorBoundary';
import { HomeView } from '../home/HomeView';

const BackupAndSyncControls = lazy(() =>
  import('./BackupAndSyncControls').then(m => ({ default: m.BackupAndSyncControls })),
);

const loadDiscoverView = () => import('../discover/DiscoverView');
const loadSavedView = () => import('../saved/SavedView');
const loadMediaView = () => import('../media/MediaView');
const loadSettingsView = () => import('../settings/SettingsView');
const loadProfileView = () => import('../settings/Preferences');

const DiscoverView = lazy(() => loadDiscoverView().then(m => ({ default: m.DiscoverView })));
const SavedView = lazy(() => loadSavedView().then(m => ({ default: m.SavedView })));
const MediaView = lazy(() => loadMediaView().then(m => ({ default: m.MediaView })));
const SettingsView = lazy(() => loadSettingsView().then(m => ({ default: m.SettingsView })));
const ProfileView = lazy(() => loadProfileView().then(m => ({ default: m.ProfileView })));

function TabSkeletonFallback() {
  return (
    <div className="space-y-4 pt-2" aria-busy="true" aria-live="polite">
      <div className="image-shimmer h-9 w-40 rounded-xl" />
      <div className="image-shimmer h-12 w-full rounded-full" />
      <div className="image-shimmer h-56 w-full rounded-[var(--card-radius)]" />
      <div className="grid grid-cols-2 gap-3">
        <div className="image-shimmer h-36 rounded-[var(--card-radius)]" />
        <div className="image-shimmer h-36 rounded-[var(--card-radius)]" />
      </div>
    </div>
  );
}

export interface AppMainContentProps {
  prefs: ReturnType<typeof usePreferences>;
  nav: ReturnType<typeof useAppNavigation>;
  src: ReturnType<typeof useSources>;
  ai: ReturnType<typeof useAIConfig>;
  reader: ReturnType<typeof useReaderSettings>;
  audio: ReturnType<typeof useAudioSession>;
  personalization: ReturnType<typeof usePersonalizationState>;
  collections: ReturnType<typeof useUserCollections>;
  feeds: ReturnType<typeof useFeedEngine>;
  notifs: ReturnType<typeof useNotifications>;
  offlinePack: ReturnType<typeof useOfflinePack>;
  bridges: ReturnType<typeof useNativeBridges>;
  shortcuts: ReturnType<typeof useGlobalShortcuts>;
  backup: ReturnType<typeof useBackupRestore>;
  deviceSync: DeviceSyncApi;
  allowDirectFetch: boolean;
  setAllowDirectFetch: Dispatch<SetStateAction<boolean>>;
  androidAutoSettings: AndroidAutoSettings;
  setAndroidAutoSettings: Dispatch<SetStateAction<AndroidAutoSettings>>;
  pendingClipUrl: string | undefined;
  setPendingClipUrl: Dispatch<SetStateAction<string | undefined>>;
  updatePreferences: (next: AppPreferences) => void;
  applyStarterPack: (pack: { sourceIds: readonly string[]; topics?: readonly NewsCategory[] }, subscribe?: boolean) => void;
  handleApplyTailoredSetup: (opts: { region: UserRegion; contentLanguages: AppLanguage[]; preferredFormats: ContentFormat[] }) => void;
  handleLoadDefaultFeed: () => void;
  handleOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
  onOpenStory?: (story: HomeStory) => void;
  onPlayBriefing: () => void;
  profileStats: { sources: number; saved: number; read: number };
}

export function AppMainContent({
  prefs,
  nav,
  src,
  ai,
  reader,
  audio,
  personalization,
  collections,
  feeds,
  notifs,
  offlinePack,
  bridges,
  shortcuts,
  backup,
  deviceSync,
  allowDirectFetch,
  setAllowDirectFetch,
  androidAutoSettings,
  setAndroidAutoSettings,
  pendingClipUrl,
  setPendingClipUrl,
  updatePreferences,
  applyStarterPack,
  handleApplyTailoredSetup,
  handleLoadDefaultFeed,
  handleOpenArticle,
  onOpenStory,
  onPlayBriefing,
  profileStats,
}: AppMainContentProps) {
  const { t } = useI18n();
  const appearance = { theme: prefs.theme, onTheme: prefs.setTheme, preferences: prefs.preferences, onPreferences: updatePreferences };

  // Preload lazy tab bundles during idle time so first tab switches never flash a loading screen.
  useEffect(() => {
    const preload = () => {
      void loadDiscoverView();
      void loadMediaView();
      void loadProfileView();
      void loadSavedView();
      void loadSettingsView();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(preload, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(preload, 250);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main id="main-content" tabIndex={-1} className="app-content" inert={nav.activeArticle ? true : undefined}>
      {(feeds.cachedStorageFailed || feeds.savedStorageFailed || feeds.historyStorageFailed) && (
        <p className="px-5 py-3 text-sm" role="status">{t('storageFailedBanner')}</p>
      )}
      {feeds.feedRateLimited && (
        <p className="settings-group mb-4 px-4 py-3 text-sm" role="status">
          {feeds.feedRateLimitedRetryAfterSeconds
            ? t('rateLimitBannerRetryAfter', { seconds: feeds.feedRateLimitedRetryAfterSeconds })
            : t('rateLimitBanner')}
        </p>
      )}
      <div
        key={nav.activeTab}
        className={`tab-transition-content${nav.tabMotion.animate ? ' tab-transition-enter' : ''}`}
        data-tab-direction={nav.tabMotion.animate ? String(nav.tabMotion.direction) : undefined}
        style={nav.tabMotion.animate ? { '--tab-enter-x': `${nav.tabMotion.enterXPx}px`, '--tab-enter-duration': `${nav.tabMotion.durationMs}ms` } as CSSProperties : undefined}
      >
        {nav.activeTab === 'home' && (
          <ErrorBoundary inline resetKey={`home:${prefs.homeCategory}`}>
            <HomeView
              stories={feeds.readerFeedSnapshot ?? feeds.homeSections[prefs.homeCategory]}
              hasActiveSources={src.activeSources.length > 0}
              onOpenBriefing={() => nav.navigate({ briefing: true })}
              onPlayBriefing={onPlayBriefing}
              briefingPlaying={audio.briefingActive}
              showHero={resolveFeedDensity(prefs.preferences) !== 'compact'}
              feedDensity={resolveFeedDensity(prefs.preferences)}
              onChangeDensity={next =>
                updatePreferences({
                  ...prefs.preferences,
                  feedDensity: next,
                  compactMode: next === 'compact',
                })
              }
              selectedCategory={prefs.homeCategory}
              onSelectCategory={next => startTransition(() => prefs.setHomeCategory(next))}
              profile={personalization.normalizedProfile}
              readingQueueIds={reader.readingQueueIds}
              readingProgress={reader.readingProgress}
              isLoading={feeds.isLoadingFeeds || (!feeds.cachedStorageReady && src.activeSources.length > 0)}
              lastUpdatedAt={feeds.lastUpdatedAt}
              pendingNewCount={feeds.pendingNewCount}
              onApplyPending={feeds.handleApplyPending}
              onRefresh={feeds.fetchLiveFeeds}
              onOpenSources={() => nav.openSettings('sources')}
              onOpenDiscover={() => nav.navigate({ tab: 'discover' })}
              onApplyStarterPack={ids => src.setSourceSubscriptions(ids, true)}
              onOpenArticle={handleOpenArticle}
              onOpenStory={onOpenStory}
              onToggleBookmark={personalization.handleToggleBookmark}
              onToggleLike={personalization.handleToggleLike}
              onToggleQueue={collections.handleToggleQueue}
              onToggleRead={personalization.handleToggleRead}
              onMarkAllRead={personalization.handleMarkAllRead}
              failedSourceCount={feeds.failedSubscribedCount}
              onOpenFailedSources={() => nav.openSettings('sources', { onlyFailed: true })}
              onDismissLessLikeThis={personalization.handleDismissLessLikeThis}
              shortcutsSuspended={Boolean(nav.activeArticle || nav.location.briefing || shortcuts.showShortcutsHelp)}
              selectedTopics={prefs.preferences.topics}
              allArticles={feeds.allArticles}
              sources={src.sources}
              smartFeeds={collections.smartFeeds}
              activeSmartFeedId={collections.activeSmartFeedId}
              onSelectSmartFeed={collections.setActiveSmartFeedId}
              onSaveSmartFeed={collections.handleSaveSmartFeed}
              onDeleteSmartFeed={collections.handleDeleteSmartFeed}
              offlineLinks={offlinePack.offlineLinks}
              offlinePackProgress={offlinePack.offlinePackProgress}
              offlinePackStatus={offlinePack.offlinePackStatus}
              onDownloadOfflinePack={() => void offlinePack.handleDownloadOfflinePack()}
              onCancelOfflinePack={offlinePack.handleCancelOfflinePack}
              mutedSourceIds={personalization.mutedSourceIds}
              onMuteSource={personalization.handleMuteSource}
              userRegion={prefs.preferences.region}
              hidePaywalled={Boolean(prefs.preferences.hidePaywalled)}
              hideMedia={Boolean(prefs.preferences.hideMedia)}
              onToggleHideMedia={() =>
                updatePreferences({ ...prefs.preferences, hideMedia: !prefs.preferences.hideMedia })
              }
              calmMode={prefs.preferences.calmMode}
              onToggleHidePaywalled={() =>
                updatePreferences({ ...prefs.preferences, hidePaywalled: !prefs.preferences.hidePaywalled })
              }
            />
          </ErrorBoundary>
        )}

        {nav.activeTab === 'discover' && (
          <ErrorBoundary inline resetKey="discover"><Suspense fallback={<TabSkeletonFallback />}>
            <DiscoverView
              articles={feeds.allArticles}
              sources={src.sources}
              profile={personalization.normalizedProfile}
              userRegion={prefs.preferences.region}
              contentLanguages={prefs.effectiveContentLanguages}
              preferredFormats={prefs.effectivePreferredFormats}
              readingQueueIds={reader.readingQueueIds}
              readingProgress={reader.readingProgress}
              mutedKeywords={collections.activeMutedRules}
              trackedKeywords={collections.trackedKeywords}
              onAddMuteKeyword={collections.handleAddMuteKeyword}
              onRemoveMuteKeyword={collections.handleRemoveMuteKeyword}
              onAddTrackedKeyword={collections.handleAddTrackedKeyword}
              onRemoveTrackedKeyword={collections.handleRemoveTrackedKeyword}
              onToggleSubscribe={src.toggleSubscribe}
              onApplyStarterPack={ids => src.setSourceSubscriptions(ids, true)}
              onOpenArticle={handleOpenArticle}
              onToggleBookmark={personalization.handleToggleBookmark}
              onToggleLike={personalization.handleToggleLike}
              onToggleQueue={collections.handleToggleQueue}
              onOpenSourcesSettings={() => nav.openSettings('sources')}
              onLoadDefaultFeed={handleLoadDefaultFeed}
              activeAudioUrl={audio.activeAudio?.media.url}
              radioPlayCounts={audio.radioPlayCounts}
              onPlayRadio={audio.handlePlayRadioStation}
              offlineLinks={offlinePack.offlineLinks}
              onMuteSource={personalization.handleMuteSource}
            />
          </Suspense></ErrorBoundary>
        )}

        {nav.activeTab === 'saved' && (
          <ErrorBoundary inline resetKey={`saved:${nav.savedPage}`}><Suspense fallback={<TabSkeletonFallback />}>
            <SavedView
              aiConfig={ai.aiConfig}
              key={nav.savedPage}
              initialPage={nav.savedPage}
              history={distinctArticles([...feeds.readArticles, ...feeds.allArticles.filter(a => personalization.normalizedProfile.readIds.includes(a.id))])}
              articles={Object.values(feeds.savedArticles)}
              queueArticles={feeds.queueArticles}
              readingQueueIds={reader.readingQueueIds}
              readingProgress={reader.readingProgress}
              highlights={reader.highlights}
              sources={src.sources}
              profile={personalization.normalizedProfile}
              onOpenArticle={handleOpenArticle}
              onToggleBookmark={personalization.handleToggleBookmark}
              onToggleLike={personalization.handleToggleLike}
              onToggleQueue={collections.handleToggleQueue}
              onRemoveFromQueue={id => reader.setReadingQueueIds(prev => prev.filter(item => item !== id))}
              onMoveQueueItem={collections.handleMoveQueueItem}
              onRemoveHighlight={id => reader.setHighlights(prev => prev.filter(item => item.id !== id))}
              onUpdateHighlightNote={collections.handleUpdateHighlightNote}
              onAdjustTopicWeight={personalization.handleAdjustTopicWeight}
              onRemoveTopicWeight={personalization.handleRemoveTopicWeight}
              onAdjustSourceWeight={personalization.handleAdjustSourceWeight}
              onRemoveSourceWeight={personalization.handleRemoveSourceWeight}
              onClearHistory={async () => {
                await clearAIResults();
                feeds.setReadArticles([]);
                personalization.setProfile(prev => ({ ...normalizeProfile(prev), readIds: [] }));
              }}
              onBack={nav.goBack}
              offlineLinks={offlinePack.offlineLinks}
              bookmarkCollections={collections.bookmarkCollections}
              onCreateBookmarkFolder={collections.handleCreateBookmarkFolder}
              onDeleteBookmarkFolder={collections.handleDeleteBookmarkFolder}
              onSetBookmarkFolder={collections.handleSetBookmarkFolder}
              onAddBookmarkTag={collections.handleAddBookmarkTag}
              onRemoveBookmarkTag={collections.handleRemoveBookmarkTag}
              onImportArticles={imported => {
                feeds.setSavedArticles(prev => {
                  const next = { ...prev };
                  for (const item of imported) {
                    if (!next[item.id]) next[item.id] = item;
                  }
                  return next;
                });
                personalization.setProfile(prev => {
                  const existing = new Set(prev.bookmarkedIds);
                  for (const item of imported) existing.add(item.id);
                  return { ...prev, bookmarkedIds: [...existing] };
                });
              }}
            />
          </Suspense></ErrorBoundary>
        )}

        {nav.activeTab === 'media' && (
          <ErrorBoundary inline resetKey="media"><Suspense fallback={<TabSkeletonFallback />}>
            <MediaView
              articles={feeds.mediaArticles}
              sources={src.sources}
              profile={personalization.normalizedProfile}
              userRegion={prefs.preferences.region}
              contentLanguages={prefs.effectiveContentLanguages}
              preferredFormats={prefs.effectivePreferredFormats}
              hasActiveSources={src.activeSources.length > 0}
              loading={feeds.isLoadingFeeds}
              background={prefs.backgroundPlayback}
              activeAudioUrl={audio.activeAudio?.media.url}
              isAudioPlaying={audio.isAudioPlaying}
              audioPositions={reader.audioPositions}
              radioFavorites={audio.radioFavorites}
              radioPlayCounts={audio.radioPlayCounts}
              initialClipUrl={pendingClipUrl}
              onClearInitialClip={() => setPendingClipUrl(undefined)}
              onPlayAudio={audio.handlePlayPersistentAudio}
              onPlayRadio={audio.handlePlayRadioStation}
              onToggleRadioFavorite={audio.handleToggleRadioFavorite}
              liked={personalization.normalizedProfile.likedIds}
              saved={personalization.normalizedProfile.bookmarkedIds}
              onLike={personalization.handleToggleLike}
              onSave={personalization.handleToggleBookmark}
              onToggleSubscribe={src.toggleSubscribe}
              onApplyStarterPack={ids => src.setSourceSubscriptions(ids, true)}
              onEngaged={personalization.handleEngagedMedia}
              onSkipClip={personalization.handleSkipClip}
              onArticle={handleOpenArticle}
              onSources={() => nav.openSettings('sources')}
            />
          </Suspense></ErrorBoundary>
        )}

        {nav.activeTab === 'profile' && (
          <ErrorBoundary inline resetKey={`profile:${nav.profilePage}`}><Suspense fallback={<TabSkeletonFallback />}>
            <ProfileView
              {...appearance}
              page={nav.profilePage}
              expandAdvanced={nav.settingsExpandAdvanced}
              onPage={(page, opts) => nav.openProfile(page, opts)}
              onBack={nav.goBack}
              stats={profileStats}
              sources={src.sources}
              onApplyStarterPack={applyStarterPack}
              onApplyTailoredSetup={handleApplyTailoredSetup}
              onSaved={() => nav.openSaved('bookmarks')}
              onHistory={() => nav.openSaved('history')}
              onSources={() => nav.openSettings('sources')}
              onAudio={() => nav.openSettings('audio')}
              onAI={() => nav.openSettings('ai')}
              onNotifications={() => nav.openSettings('notifications')}
              onOpenSettingsSection={(sec, opts) => nav.openSettings(sec, opts)}
              onResetAlgorithm={personalization.handleResetAlgorithm}
              aiConfig={ai.aiConfig}
              onUpdateAIConfig={ai.updateAIConfig}
              ttsConfig={ai.ttsConfig}
              onUpdateTTSConfig={ai.updateTTSConfig}
              androidAutoUsed={bridges.androidAutoUsed}
              backupControls={(
                <Suspense fallback={null}>
                  <BackupAndSyncControls
                    backupStatus={backup.backupStatus}
                    backupPassphrase={backup.backupPassphrase}
                    onBackupPassphraseChange={backup.setBackupPassphrase}
                    onExportBackup={backup.exportBackup}
                    onImportBackup={file => void backup.importBackup(file)}
                    onResetRadioUsage={() => audio.setRadioPlayCounts({})}
                    deviceSync={deviceSync}
                  />
                </Suspense>
              )}
              autoTranslate={prefs.autoTranslate}
              onAutoTranslate={prefs.setAutoTranslate}
              fontFamily={reader.fontFamily}
              onFontFamily={reader.setFontFamily}
              newspaperMode={reader.newspaperMode}
              onNewspaperMode={reader.setNewspaperMode}
              allowDirectFetch={allowDirectFetch}
              onAllowDirectFetch={setAllowDirectFetch}
            />
          </Suspense></ErrorBoundary>
        )}

        {nav.activeTab === 'settings' && (
          <ErrorBoundary inline resetKey={`settings:${nav.settingsSection}`}><Suspense fallback={<TabSkeletonFallback />}>
            <SettingsView
              key={nav.settingsSection}
              feedHealth={src.feedHealth}
              initialSection={nav.settingsSection}
              initialExpandAdvanced={nav.settingsExpandAdvanced}
              initialOnlyFailed={nav.sourcesInitialOnlyFailed}
              fullTextSourceIds={prefs.preferences.fullTextSourceIds ?? []}
              sources={src.sources}
              profile={personalization.normalizedProfile}
              userRegion={prefs.preferences.region}
              contentLanguages={prefs.effectiveContentLanguages}
              preferredFormats={prefs.effectivePreferredFormats}
              staleSources={feeds.staleSources}
              onDismissStaleSource={personalization.handleDismissStaleSource}
              aiConfig={ai.aiConfig}
              ttsConfig={ai.ttsConfig}
              backgroundPlayback={prefs.backgroundPlayback}
              onBackgroundPlayback={prefs.setBackgroundPlayback}
              androidAutoUsed={bridges.androidAutoUsed}
              androidAutoSettings={bridges.androidAutoUsed ? androidAutoSettings : undefined}
              onAndroidAutoSettings={bridges.androidAutoUsed ? setAndroidAutoSettings : undefined}
              onRefreshAndroidAuto={bridges.refreshAndroidAuto}
              notifications={notifs.notifications}
              briefingSettings={prefs.briefingSettings}
              onBriefingSettings={prefs.setBriefingSettings}
              onImportSources={imported => src.setSources(prev => mergeImportedSources(prev, imported))}
              onToggleSource={src.toggleSubscribe}
              onSetSourceSubscriptions={src.setSourceSubscriptions}
              onApplyStarterPack={applyStarterPack}
              onAddCustomSource={s => src.setSources(prev => (prev.some(item => item.url === s.url) ? prev : [s, ...prev]))}
              onUpdateSource={src.updateSource}
              onRemoveCustomSource={id => src.setSources(prev => prev.filter(s => s.id !== id))}
              onToggleFullText={(sourceId, enabled) => (enabled ? prefs.enableFullTextSource(sourceId) : prefs.disableFullTextSource(sourceId))}
              onRetrySource={feeds.handleRetrySource}
              onUpdateAIConfig={ai.updateAIConfig}
              onUpdateTTSConfig={ai.updateTTSConfig}
              pushStatus={notifs.pushStatus}
              pushPermissionDenied={notifs.pushPermissionDenied}
              requestingPushPermission={notifs.requestingPushPermission}
              onUpdateNotifications={next => void notifs.handleNotificationSettings(next)}
              onSendTestNotification={notifs.handleSendTestNotification}
              onResetAlgorithm={personalization.handleResetAlgorithm}
              onBackHome={nav.goBack}
            />
          </Suspense></ErrorBoundary>
        )}
      </div>
    </main>
  );
}

import * as ExpoLinking from 'expo-linking';
import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Alert, BackHandler, Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import TabBar from './components/TabBar';
import OnboardingOverlay from './components/OnboardingOverlay';
import PostOptionsMenu from './components/PostOptionsMenu';
import ProfileSetupSheet from './components/ProfileSetupSheet';
import { EVENTS, getEventById } from './data/events';
import { findGuideContext } from './data/immigration';
import { getJobById } from './data/jobs';
import { getMemberById, getMutualConnections } from './data/members';
import { getPostById, POSTS } from './data/posts';
import { DEFAULT_PROFILE } from './data/profile';
import { updateDisplayName } from './lib/authService';
import { blockUser, unblockUser, fetchBlockedByMe, fetchBlockedMe } from './lib/blockService';
import { reportContent } from './lib/reportService';
import { DEFAULT_SETTINGS } from './lib/chatUtils';
import { createEvent, fetchEvents, registerForEvent } from './lib/eventService';
import { ensureConversation, sendMessage, subscribeToConversations } from './lib/messageService';
import { getPostShareUrl } from './lib/sharePost';
import {
  addConnection,
  migrateLocalConnections,
  removeConnection,
  subscribeToConnections,
} from './lib/connectionService';
import { DEV_MODE_SKIP_AUTH } from './lib/devMode';
import { auth } from './lib/firebase';
import { useTheme } from './lib/ThemeContext';
import { useI18n } from './lib/i18n';
import {
  getFirstName,
  getProfileCityLabel,
  mergeProfiles,
  mergeProfileWithAuth,
  needsProfileSetup,
  profileFromNewUser,
  buildUserProfileDoc,
  profileToFirestoreUpdate,
} from './lib/profileUtils';
import {
  loadAppState,
  loadOnboardingSeen,
  saveAppState,
  saveOnboardingSeen,
} from './lib/storage';
import { getOwnPosts, getPostsByAuthorName, isOwnPost } from './lib/postUtils';
import { containsObjectionableContent } from './utils/contentFilter';
import {
  addReplyToPost,
  createPost,
  deletePost,
  fetchPosts,
  updatePost,
} from './lib/postService';
import {
  createUserProfile,
  fetchUserProfile,
  profileDocToMember,
  searchUsers,
  updateUserProfile,
} from './lib/userProfileService';
import ChatScreen from './screens/ChatScreen';
import ChecklistScreen from './screens/ChecklistScreen';
import ConnectionsScreen from './screens/ConnectionsScreen';
import EditProfileScreen from './screens/EditProfileScreen';
import EventDetailScreen from './screens/EventDetailScreen';
import CreateEventScreen from './screens/CreateEventScreen';
import CreatePostScreen from './screens/CreatePostScreen';
import FeedScreen from './screens/FeedScreen';
import GlobalSearchScreen from './screens/GlobalSearchScreen';
import HelpScreen from './screens/HelpScreen';
import HomeScreen from './screens/HomeScreen';
import OverviewScreen from './screens/OverviewScreen';
import AiChatScreen from './screens/AiChatScreen';
import ImmigrationScreen from './screens/ImmigrationScreen';
import ImmigrationGuideScreen from './screens/ImmigrationGuideScreen';
import JobDetailScreen from './screens/JobDetailScreen';
import JobsScreen from './screens/JobsScreen';
import MemberDetailScreen from './screens/MemberDetailScreen';
import MessagesScreen from './screens/MessagesScreen';
import MyEventsScreen from './screens/MyEventsScreen';
import MyPostsScreen from './screens/MyPostsScreen';
import NetworkingScreen from './screens/NetworkingScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import PostDetailScreen from './screens/PostDetailScreen';
import ProfileScreen from './screens/ProfileScreen';
import ResourcesScreen from './screens/ResourcesScreen';
import SavedJobsScreen from './screens/SavedJobsScreen';
import SettingsScreen from './screens/SettingsScreen';
import BlockedUsersScreen from './screens/BlockedUsersScreen';
import { CHECKLIST_ITEMS } from './data/checklist';
import {
  applyPushPreference,
  configureNotificationHandler,
  requestPushPermission,
  subscribeToPushTaps,
  syncPushToken,
} from './lib/pushService';
import {
  markAllNotificationsRead as markAllNotificationsReadInDb,
  markNotificationRead as markNotificationReadInDb,
  subscribeToNotifications,
} from './lib/notificationService';
import { uploadPostImage, uploadProfilePhoto, uploadProfileCover } from './lib/postImageService';

const VALID_TABS = ['home', 'jobs', 'overview', 'resources', 'immigration', 'ai', 'networking', 'profile'];

const VALID_PROFILE_VIEWS = new Set([
  'saved',
  'edit',
  'messages',
  'connections',
  'checklist',
  'feed',
  'events',
  'myPosts',
  'notifications',
  'help',
  'settings',
  'blockedUsers',
]);

function restoreTab(value) {
  return VALID_TABS.includes(value) ? value : 'home';
}

function restoreProfileView(value) {
  return VALID_PROFILE_VIEWS.has(value) ? value : null;
}

function AppContent() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [tab, setTab] = useState('home');
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [selectedChatMemberId, setSelectedChatMemberId] = useState(null);
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [selectedGuide, setSelectedGuide] = useState(null);
  const [showFeed, setShowFeed] = useState(false);
  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showCreateEvent, setShowCreateEvent] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [menuPost, setMenuPost] = useState(null);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingReady, setOnboardingReady] = useState(false);
  const [profileView, setProfileView] = useState(null);
  const [profileReturnTab, setProfileReturnTab] = useState(null);
  const [feedCategory, setFeedCategory] = useState('Все');
  const [savedJobIds, setSavedJobIds] = useState([]);
  const [savedPostIds, setSavedPostIds] = useState([]);
  const [connectedIds, setConnectedIds] = useState([]);
  const [blockedByMe, setBlockedByMe] = useState([]);
  const [blockedMe, setBlockedMe] = useState([]);
  const [registeredEventIds, setRegisteredEventIds] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [checkedChecklistIds, setCheckedChecklistIds] = useState([]);
  const [likedPostIds, setLikedPostIds] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [userId, setUserId] = useState(null);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [posts, setPosts] = useState(POSTS);
  const [events, setEvents] = useState(EVENTS);
  const [conversations, setConversations] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [showProfileSetup, setShowProfileSetup] = useState(false);
  const [firestoreMember, setFirestoreMember] = useState(null);
  const [chatMemberProfile, setChatMemberProfile] = useState(null);
  const postsRef = useRef(posts);
  const hydratedUserIdRef = useRef(null);

  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  useEffect(() => {
    loadOnboardingSeen().then((seen) => {
      setShowOnboarding(!seen);
      setOnboardingReady(true);
    });
  }, []);

  const completeOnboarding = async () => {
    await saveOnboardingSeen();
    setShowOnboarding(false);
  };

  useEffect(() => {
    if (!userId) {
      setBlockedByMe([]);
      setBlockedMe([]);
      return undefined;
    }

    let cancelled = false;
    Promise.all([fetchBlockedByMe(userId), fetchBlockedMe(userId)])
      .then(([byMe, me]) => {
        if (cancelled) return;
        setBlockedByMe(byMe);
        setBlockedMe(me);
      })
      .catch(() => {
        if (!cancelled) {
          setBlockedByMe([]);
          setBlockedMe([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const hiddenUserIds = useMemo(
    () => new Set([...blockedByMe, ...blockedMe]),
    [blockedByMe, blockedMe],
  );

  const handleBlockMember = (memberId) => {
    if (!userId || !memberId) return;
    setBlockedByMe((prev) => (prev.includes(memberId) ? prev : [...prev, memberId]));
    blockUser(userId, memberId).catch(() => {
      setBlockedByMe((prev) => prev.filter((id) => id !== memberId));
      Alert.alert(t('settings.error'), t('app.blockUserError'));
    });
    reportContent(userId, 'user', memberId, 'blocked_by_user').catch(() => {});
  };

  const handleUnblockMember = async (memberId) => {
    if (!userId || !memberId) return;
    try {
      await unblockUser(userId, memberId);
      setBlockedByMe((prev) => prev.filter((id) => id !== memberId));
    } catch {
      Alert.alert(t('settings.error'), t('app.unblockUserError'));
    }
  };

  const handleReportMember = (memberId) => {
    if (!userId || !memberId) return;
    reportContent(userId, 'user', memberId)
      .then(() => Alert.alert(t('app.thanks'), t('app.reportSentMessage')))
      .catch(() => Alert.alert(t('settings.error'), t('app.reportError')));
  };

  useEffect(() => {
    configureNotificationHandler();
  }, []);

  // Пуши: обновить токен этого устройства (без диалога) и слушать ленту.
  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      return undefined;
    }
    syncPushToken(userId);
    return subscribeToNotifications(userId, setNotifications);
  }, [userId]);

  // Друзья (связи) — источник истины на сервере. Подписываемся при входе.
  useEffect(() => {
    if (!userId) return undefined;
    return subscribeToConnections(userId, setConnectedIds);
  }, [userId]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUserId(user?.uid ?? null);
      if (!user) setHydrated(false);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady) return undefined;
    if (!userId && !DEV_MODE_SKIP_AUTH) return undefined;

    let cancelled = false;
    setHydrated(false);

    Promise.all([
      loadAppState(userId),
      userId ? fetchUserProfile(userId).catch(() => null) : Promise.resolve(null),
      fetchPosts().catch(() => null),
      fetchEvents().catch(() => null),
    ]).then(async ([saved, firestoreProfile, firestorePosts, firestoreEvents]) => {
      if (cancelled) return;

      const user = auth.currentUser;
      let mergedProfile;

      if (DEV_MODE_SKIP_AUTH && !userId) {
        mergedProfile = saved.profile ?? DEFAULT_PROFILE;
      } else if (!firestoreProfile && !saved.profile && user) {
        mergedProfile = profileFromNewUser(user, user.displayName ?? '');
        try {
          await createUserProfile(userId, buildUserProfileDoc(userId, mergedProfile));
        } catch {
          // Firestore may be unavailable offline
        }
      } else if (!firestoreProfile && saved.profile && user) {
        mergedProfile = mergeProfileWithAuth(saved.profile, user);
        try {
          await createUserProfile(userId, buildUserProfileDoc(userId, mergedProfile));
        } catch {
          // keep local profile
        }
      } else {
        mergedProfile = mergeProfiles(firestoreProfile, saved.profile, user);
      }

      setProfile(mergedProfile);
      setSavedJobIds(saved.savedJobIds ?? []);
      setSavedPostIds(saved.savedPostIds ?? []);
      setConnectedIds(saved.connectedIds ?? []);
      if (userId && saved.connectedIds?.length) {
        migrateLocalConnections(userId, saved.connectedIds);
      }
      setRegisteredEventIds(saved.registeredEventIds ?? []);
      setCheckedChecklistIds(saved.checkedChecklistIds ?? []);
      setLikedPostIds(saved.likedPostIds ?? []);
      setPosts(firestorePosts ?? POSTS);
      setEvents(firestoreEvents ?? EVENTS);
      setSettings({ ...DEFAULT_SETTINGS, ...saved.settings });
      setShowProfileSetup(false);
      if (hydratedUserIdRef.current !== userId) {
        setTab(restoreTab(saved.tab));
        hydratedUserIdRef.current = userId;
      }
      setProfileView(restoreProfileView(saved.profileView));
      setProfileReturnTab(
        saved.profileReturnTab && VALID_TABS.includes(saved.profileReturnTab)
          ? saved.profileReturnTab
          : null,
      );
      setFeedCategory(
        typeof saved.feedCategory === 'string' ? saved.feedCategory : 'Все',
      );
      setSelectedJobId(null);
      setSelectedEventId(null);
      setSelectedMemberId(null);
      setSelectedChatMemberId(null);
      setSelectedPostId(null);
      setSelectedGuide(null);
      setShowFeed(false);
      setShowCreatePost(false);
      setShowSearch(false);
      setShowNotifications(false);
      setHydrated(true);
      if (needsProfileSetup(mergedProfile)) {
        setShowProfileSetup(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [userId, authReady]);

  useEffect(() => {
    if (!hydrated) return undefined;
    if (!userId && !DEV_MODE_SKIP_AUTH) return undefined;
    if (!userId) return undefined;
    return subscribeToConversations(userId, setConversations);
  }, [hydrated, userId]);

  useEffect(() => {
    if (!selectedMemberId) {
      setFirestoreMember(null);
      return undefined;
    }

    const mockMember = getMemberById(selectedMemberId);
    if (mockMember) {
      setFirestoreMember(null);
      return undefined;
    }

    let cancelled = false;
    fetchUserProfile(selectedMemberId)
      .then((doc) => {
        if (cancelled || !doc) return;
        setFirestoreMember(profileDocToMember(doc));
      })
      .catch(() => {
        if (!cancelled) setFirestoreMember(null);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMemberId]);

  useEffect(() => {
    if (!selectedChatMemberId) {
      setChatMemberProfile(null);
      return undefined;
    }

    const mockMember = getMemberById(selectedChatMemberId);
    if (mockMember) {
      setChatMemberProfile(mockMember);
      return undefined;
    }

    let cancelled = false;
    fetchUserProfile(selectedChatMemberId)
      .then((doc) => {
        if (cancelled || !doc) return;
        setChatMemberProfile(profileDocToMember(doc));
      })
      .catch(() => {
        if (!cancelled) setChatMemberProfile(null);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedChatMemberId]);

  useEffect(() => {
    if (!hydrated) return;
    if (!userId && !DEV_MODE_SKIP_AUTH) return;
    saveAppState(userId, {
      profile,
      savedJobIds,
      savedPostIds,
      connectedIds,
      registeredEventIds,
      checkedChecklistIds,
      likedPostIds,
      settings,
      tab,
      profileView,
      profileReturnTab,
      feedCategory,
    });
  }, [
    hydrated,
    userId,
    profile,
    savedJobIds,
    savedPostIds,
    connectedIds,
    registeredEventIds,
    checkedChecklistIds,
    likedPostIds,
    settings,
    tab,
    profileView,
    profileReturnTab,
    feedCategory,
  ]);

  const handleSaveProfile = async (nextProfile) => {
    const nameToCheck = nextProfile.name?.trim() ?? '';
    const bioToCheck = nextProfile.bio?.trim() ?? '';
    if (containsObjectionableContent(nameToCheck) || containsObjectionableContent(bioToCheck)) {
      Alert.alert(t('app.objectionableContentTitle'), t('app.objectionableContentError'));
      return;
    }

    setProfile(nextProfile);
    if (!userId) return;
    try {
      if (nextProfile.name?.trim()) {
        await updateDisplayName(nextProfile.name.trim());
      }

      // Upload profile photo and cover photo in parallel if they're local URIs
      let profilePhotoUri = nextProfile.photoUri;
      let coverPhotoUri = nextProfile.coverPhoto;
      const isLocalUri = (uri) => uri && (uri.startsWith('file://') || uri.startsWith('content://'));

      const [profilePhotoResult, coverPhotoResult] = await Promise.all([
        isLocalUri(profilePhotoUri)
          ? uploadProfilePhoto(userId, profilePhotoUri).catch((error) => {
              console.error('Failed to upload profile photo:', error);
              return profile.photoUri ?? null;
            })
          : Promise.resolve(profilePhotoUri),
        isLocalUri(coverPhotoUri)
          ? uploadProfileCover(userId, coverPhotoUri).catch((error) => {
              console.error('Failed to upload cover photo:', error);
              return profile.coverPhoto ?? null;
            })
          : Promise.resolve(coverPhotoUri),
      ]);
      profilePhotoUri = profilePhotoResult;
      coverPhotoUri = coverPhotoResult;

      const profileToSave = {
        ...profileToFirestoreUpdate(nextProfile),
        photoUri: profilePhotoUri,
        coverPhoto: coverPhotoUri,
      };

      await updateUserProfile(userId, profileToSave);
    } catch {
      // profile saved locally even if cloud sync fails
    }
  };

  const getProfileBackLabel = () =>
    t(`backLabel.${profileReturnTab ?? 'profile'}`);

  const closeProfileView = () => {
    const returnTab = profileReturnTab;
    setProfileView(null);
    setProfileReturnTab(null);
    if (returnTab) {
      setTab(returnTab);
    }
  };

  const openNotifications = () => {
    setSelectedJobId(null);
    setSelectedEventId(null);
    setSelectedMemberId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(null);
    setSelectedGuide(null);
    setShowFeed(false);
    setShowCreatePost(false);
    setShowSearch(false);
    setProfileView(null);
    setProfileReturnTab(null);
    setShowNotifications(true);
  };

  const openMessages = () => {
    clearOverlays();
    setProfileReturnTab(tab);
    setTab('profile');
    setProfileView('messages');
  };

  const openSavedJobs = () => {
    clearOverlays();
    setTab('profile');
    setProfileView('saved');
  };

  const handleProfileSetupComplete = async (nextProfile) => {
    await handleSaveProfile(nextProfile);
    setShowProfileSetup(false);
  };

  const toggleSaveJob = (id) => {
    setSavedJobIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSavePost = (id) => {
    setSavedPostIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  // Отправить пост другу в личку: кладём превью + ссылку в чат (ссылка
  // открывает пост по deep link). Текст проходит фильтр/модерацию чата.
  const sendPostToFriend = async (post, friend) => {
    const myUid = auth.currentUser?.uid ?? userId;
    if (!myUid || !friend?.id || !post) return false;
    try {
      const myName = getFirstName(profile, auth.currentUser);
      const convId = await ensureConversation(myUid, friend.id, friend.name || '', myName);
      const preview = (post.content || '').trim().slice(0, 140);
      const url = getPostShareUrl(post.id);
      const text = [`${post.author}:`, preview, url].filter(Boolean).join('\n');
      await sendMessage(convId, myUid, text);
      return true;
    } catch (err) {
      console.warn('[sendPostToFriend] failed', err);
      return false;
    }
  };

  const connectMember = (id) => {
    setConnectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    const uid = auth.currentUser?.uid ?? userId;
    if (uid && id) {
      addConnection(uid, id).catch((err) => console.warn('[connect] failed', err));
    }
  };

  const disconnectMember = (id) => {
    setConnectedIds((prev) => prev.filter((x) => x !== id));
    const uid = auth.currentUser?.uid ?? userId;
    if (uid && id) {
      removeConnection(uid, id).catch((err) => console.warn('[disconnect] failed', err));
    }
  };

  const registerEvent = (id) => {
    setRegisteredEventIds((prev) =>
      prev.includes(id) ? prev : [...prev, id],
    );
    const uid = auth.currentUser?.uid ?? userId;
    if (!uid) return;
    registerForEvent(id, uid)
      .then(() => requestPushPermission(uid))
      .catch((err) => console.warn('[events] register failed', err));
  };

  const toggleChecklistItem = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const markNotificationRead = (id) => {
    if (!userId) return;
    markNotificationReadInDb(userId, id).catch((err) =>
      console.warn('[notifications] mark read failed', err),
    );
  };

  const markAllNotificationsRead = () => {
    if (!userId) return;
    markAllNotificationsReadInDb(userId).catch((err) =>
      console.warn('[notifications] mark all read failed', err),
    );
  };

  const toggleLikePost = (id) => {
    setLikedPostIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const openChecklistGuide = (guideLink) => {
    const ctx = findGuideContext(guideLink.sectionId, guideLink.id);
    if (ctx) {
      setProfileView(null);
      setTab('immigration');
      setSelectedGuide(ctx);
    }
  };

  const addPost = async ({ content, category, imageUri }) => {
    const text = content.trim();
    if (!text && !imageUri) return;

    if (text && containsObjectionableContent(text)) {
      Alert.alert(
        t('app.objectionableContentTitle'),
        t('app.objectionableContentError'),
      );
      throw new Error(t('app.objectionableContentError'));
    }

    const authorId = auth.currentUser?.uid ?? userId;
    if (!authorId) {
      throw new Error(t('app.signInToPostError'));
    }

    const firstName = getFirstName(profile, auth.currentUser);

    let remoteImageUri = null;
    if (imageUri) {
      if (imageUri.startsWith('http://') || imageUri.startsWith('https://')) {
        remoteImageUri = imageUri;
      } else {
        remoteImageUri = await uploadPostImage(authorId, imageUri);
      }
    }

    const payload = {
      author: firstName,
      city: getProfileCityLabel(profile),
      content: text,
      category,
      imageUri: remoteImageUri,
    };

    const created = await createPost(authorId, payload);
    setPosts((prev) => [created, ...prev]);
  };

  const closeCreatePost = () => {
    setShowCreatePost(false);
    setEditingPost(null);
  };

  const handlePublishPost = async (input) => {
    await addPost(input);
    closeCreatePost();
  };

  const handleUpdatePost = async (input) => {
    if (!editingPost) return;

    // Проверка до try: внутри него catch делает оптимистичное локальное
    // обновление и проглотил бы ошибку фильтра, пропустив правку в UI.
    if (containsObjectionableContent(input.content)) {
      Alert.alert(
        t('app.objectionableContentTitle'),
        t('app.objectionableContentError'),
      );
      throw new Error(t('app.objectionableContentError'));
    }

    try {
      const updated = await updatePost(editingPost.id, input);
      setPosts((prev) => prev.map((p) => (p.id === editingPost.id ? updated : p)));
    } catch {
      throw new Error(t('createPost.saveError'));
    }
    closeCreatePost();
  };

  const closeCreateEvent = () => setShowCreateEvent(false);

  const handlePublishEvent = async (input) => {
    const authorId = auth.currentUser?.uid ?? userId;
    if (!authorId) {
      throw new Error(t('app.signInToCreateEventError'));
    }

    // Поля проверяем по отдельности: склеенная строка может дать ложное
    // срабатывание на стыке (нормализация удаляет пробелы).
    const hasObjectionable = [input.title, input.description, input.venue].some(
      (field) => containsObjectionableContent(field),
    );
    if (hasObjectionable) {
      Alert.alert(
        t('app.objectionableContentTitle'),
        t('app.objectionableContentError'),
      );
      throw new Error(t('app.objectionableContentError'));
    }

    const host = getFirstName(profile, auth.currentUser);
    const created = await createEvent(authorId, { ...input, host });
    setEvents((prev) => [created, ...prev]);
    closeCreateEvent();
  };

  const currentAuthorId = auth.currentUser?.uid ?? userId ?? 'guest';

  const handleEditPost = () => {
    if (!menuPost) return;
    if (!isOwnPost(menuPost, currentAuthorId)) {
      setMenuPost(null);
      Alert.alert(t('app.notAvailable'), t('app.editOwnPostsOnly'));
      return;
    }
    setEditingPost(menuPost);
    setMenuPost(null);
    setShowCreatePost(true);
  };

  const handleBlockPostAuthor = () => {
    if (!menuPost?.authorId) return;
    const authorId = menuPost.authorId;
    setMenuPost(null);
    Alert.alert(
      t('postMenu.blockAuthorConfirmTitle'),
      t('postMenu.blockAuthorConfirmMessage'),
      [
        { text: t('postMenu.cancel'), style: 'cancel' },
        {
          text: t('postMenu.blockAuthor'),
          style: 'destructive',
          onPress: () => handleBlockMember(authorId),
        },
      ],
    );
  };

  const handleDeletePost = () => {
    if (!menuPost) return;
    const post = menuPost;

    if (!isOwnPost(post, currentAuthorId)) {
      setMenuPost(null);
      Alert.alert(t('app.notAvailable'), t('app.deleteOwnPostsOnly'));
      return;
    }

    setMenuPost(null);

    const removePost = async () => {
      try {
        await deletePost(post.id);
        setPosts((prev) => prev.filter((p) => p.id !== post.id));
        if (selectedPostId === post.id) {
          setSelectedPostId(null);
        }
      } catch {
        Alert.alert(t('settings.error'), t('app.deletePostError'));
      }
    };

    if (Platform.OS === 'web') {
      const confirmed = window.confirm(
        `${t('app.deletePostConfirmTitle')} ${t('app.deletePostConfirmMessage')}`,
      );
      if (confirmed) {
        void removePost();
      }
      return;
    }

    Alert.alert(t('app.deletePostConfirmTitle'), t('app.deletePostConfirmMessage'), [
      { text: t('app.cancel'), style: 'cancel' },
      {
        text: t('app.delete'),
        style: 'destructive',
        onPress: () => {
          void removePost();
        },
      },
    ]);
  };

  const handleReportPost = () => {
    if (!menuPost) return;
    const post = menuPost;
    setMenuPost(null);
    const reporterId = auth.currentUser?.uid ?? userId;
    if (!reporterId) return;
    reportContent(reporterId, 'post', post.id)
      .then(() => Alert.alert(t('app.thanks'), t('app.reportSentMessage')))
      .catch(() => Alert.alert(t('settings.error'), t('app.reportError')));
  };

  // Возвращает true, если комментарий сохранён — экран очищает поле ввода только тогда.
  const addReply = async (postId, reply) => {
    const authorUid = auth.currentUser?.uid ?? userId;
    if (!authorUid) return false;

    if (reply.text && containsObjectionableContent(reply.text)) {
      Alert.alert(t('app.objectionableContentTitle'), t('app.objectionableContentError'));
      return false;
    }

    try {
      const saved = await addReplyToPost(postId, authorUid, {
        author: reply.author,
        text: reply.text,
      });
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, replies: [...(post.replies ?? []), saved] }
            : post,
        ),
      );
      // Разрешение на пуши просим в момент действия: человек ждёт ответа.
      requestPushPermission(authorUid);
      return true;
    } catch {
      Alert.alert(t('settings.error'), t('app.replyError'));
      return false;
    }
  };

  const refreshPosts = async () => {
    try {
      const latest = await fetchPosts();
      setPosts(latest);
    } catch {
      // keep current posts on refresh failure
    }
  };

  const clearOverlays = () => {
    setSelectedJobId(null);
    setSelectedEventId(null);
    setSelectedMemberId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(null);
    setSelectedGuide(null);
    setShowFeed(false);
    setShowCreatePost(false);
    setShowCreateEvent(false);
    setShowSearch(false);
    setShowNotifications(false);
    setProfileView(null);
    setProfileReturnTab(null);
  };

  const openChecklist = () => {
    clearOverlays();
    setTab('profile');
    setProfileView('checklist');
  };

  const openGuide = (section, item) => {
    setSelectedJobId(null);
    setSelectedEventId(null);
    setSelectedMemberId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(null);
    setSelectedGuide({ section, item });
  };

  const closeNotifications = () => {
    setShowNotifications(false);
    setProfileView(null);
    setProfileReturnTab(null);
    if (tab !== 'home') {
      setTab('home');
    }
  };

  const handleNavigate = (id) => {
    const routes = {
      work: 'jobs',
      immigration: 'immigration',
      ai: 'ai',
      networking: 'networking',
      profile: 'profile',
    };
    if (routes[id]) {
      clearOverlays();
      setTab(routes[id]);
    }
  };

  const handleTabChange = (nextTab) => {
    clearOverlays();
    setTab(nextTab);
    if (!hydrated) return;
    const uid = userId ?? 'guest';
    saveAppState(uid, {
      profile,
      savedJobIds,
      savedPostIds,
      connectedIds,
      registeredEventIds,
      checkedChecklistIds,
      likedPostIds,
      settings,
      tab: nextTab,
      profileView: null,
      profileReturnTab: null,
      feedCategory,
    });
  };

  const openJob = (id) => {
    setSelectedEventId(null);
    setSelectedMemberId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(null);
    setSelectedJobId(id);
  };

  const openEvent = (id) => {
    setSelectedJobId(null);
    setSelectedMemberId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(null);
    setSelectedEventId(id);
  };

  const openMember = (id) => {
    setSelectedJobId(null);
    setSelectedEventId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(null);
    setSelectedMemberId(id);
  };

  const openOwnProfile = () => {
    clearOverlays();
    setProfileReturnTab(tab);
    setTab('profile');
    setProfileView(null);
  };

  const openTagFeed = (tag) => {
    const category = getCategoryForInterest(tag);
    setFeedCategory(category);
    setTab('profile');
    setProfileView('feed');
  };

  const openCommunityFeed = () => {
    setFeedCategory('Все');
    setTab('profile');
    setProfileView('feed');
  };

  const openProfileSubview = (view) => {
    setSelectedJobId(null);
    setSelectedEventId(null);
    setSelectedMemberId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(null);
    setSelectedGuide(null);
    setShowFeed(false);
    setShowCreatePost(false);
    setShowSearch(false);
    setShowNotifications(false);
    setTab('profile');
    setProfileView(view);
  };

  const closeTagFeed = () => {
    setProfileView(null);
    setFeedCategory('Все');
  };

  const openPost = (id) => {
    setSelectedJobId(null);
    setSelectedEventId(null);
    setSelectedMemberId(null);
    setSelectedChatMemberId(null);
    setSelectedPostId(id);
  };

  useEffect(() => {
    if (!hydrated) return undefined;

    const openPostFromLink = (parsed) => {
      const rawId = parsed?.queryParams?.post;
      const postId = Array.isArray(rawId) ? rawId[0] : rawId;
      if (!postId || !getPostById(postId, postsRef.current)) return;

      setShowCreatePost(false);
      setShowFeed(false);
      setShowSearch(false);
      setProfileView(null);
      setTab('home');
      openPost(postId);
    };

    ExpoLinking.parseInitialURLAsync().then(openPostFromLink);

    const subscription = ExpoLinking.addEventListener('url', ({ url }) => {
      openPostFromLink(ExpoLinking.parse(url));
    });

    return () => subscription.remove();
  }, [hydrated]);

  const openChat = (id) => {
    setSelectedChatMemberId(id);
  };

  const openMessage = (memberId) => {
    setSelectedMemberId(null);
    setSelectedChatMemberId(memberId);
  };

  const openPostFromNotification = async (postId) => {
    if (!getPostById(postId, postsRef.current)) {
      try {
        const latest = await fetchPosts();
        setPosts(latest);
        postsRef.current = latest;
      } catch {
        // без сети откроем то, что есть
      }
    }
    if (getPostById(postId, postsRef.current)) openPost(postId);
  };

  const openNotificationItem = (item) => {
    markNotificationRead(item.id);
    setShowNotifications(false);
    setProfileView(null);
    if (item.type === 'comment' && item.postId) openPostFromNotification(item.postId);
  };

  // Нажатие на пуш. Через ref — обработчик видит актуальное состояние.
  const handlePushTapRef = useRef(null);
  handlePushTapRef.current = (data) => {
    clearOverlays();
    if (data.type === 'message' && data.fromUid) {
      setSelectedChatMemberId(data.fromUid);
    } else if (data.type === 'comment' && data.postId) {
      openPostFromNotification(data.postId);
    } else if (data.type === 'event' && data.eventId) {
      setSelectedEventId(data.eventId);
    }
  };

  useEffect(() => {
    if (!hydrated || !userId) return;
    applyPushPreference(userId, {
      enabled: settings.pushEnabled !== false,
      events: settings.eventReminders !== false,
    });
  }, [hydrated, userId, settings.pushEnabled, settings.eventReminders]);

  useEffect(() => {
    if (!hydrated) return undefined;
    return subscribeToPushTaps((data) => handlePushTapRef.current?.(data));
  }, [hydrated]);

  const selectedJob = selectedJobId ? getJobById(selectedJobId) : null;
  const selectedEvent = selectedEventId ? getEventById(selectedEventId, events) : null;

  const selectedMember = selectedMemberId
    ? (getMemberById(selectedMemberId) ?? firestoreMember)
    : null;
  // Комментарии заблокированных (и заблокировавших) пользователей скрываем так же, как их посты.
  const withoutHiddenReplies = (post) =>
    post && {
      ...post,
      replies: (post.replies ?? []).filter((reply) => !hiddenUserIds.has(reply.authorId)),
    };
  const selectedPost = selectedPostId
    ? withoutHiddenReplies(getPostById(selectedPostId, posts))
    : null;
  const chatMember = chatMemberProfile;

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showNotifications) {
        closeNotifications();
        return true;
      }
      if (menuPost) {
        setMenuPost(null);
        return true;
      }
      if (showCreatePost) {
        closeCreatePost();
        return true;
      }
      if (showCreateEvent) {
        closeCreateEvent();
        return true;
      }
      if (showSearch) {
        setShowSearch(false);
        return true;
      }
      if (selectedGuide) {
        setSelectedGuide(null);
        return true;
      }
      if (selectedJob) {
        setSelectedJobId(null);
        return true;
      }
      if (selectedEvent) {
        setSelectedEventId(null);
        return true;
      }
      if (selectedMember) {
        setSelectedMemberId(null);
        return true;
      }
      if (selectedPost) {
        setSelectedPostId(null);
        return true;
      }
      if (chatMember) {
        setSelectedChatMemberId(null);
        return true;
      }
      if (tab === 'home' && showFeed) {
        setShowFeed(false);
        return true;
      }
      if (profileView) {
        if (profileView === 'feed') {
          closeTagFeed();
        } else if (profileReturnTab) {
          closeProfileView();
        } else {
          setProfileView(null);
        }
        return true;
      }
      if (['resources', 'immigration', 'networking'].includes(tab)) {
        setTab('overview');
        return true;
      }
      return false;
    });

    return () => subscription.remove();
  }, [
    showNotifications,
    menuPost,
    showCreatePost,
    showCreateEvent,
    showSearch,
    selectedGuide,
    selectedJob,
    selectedEvent,
    selectedMember,
    selectedPost,
    chatMember,
    tab,
    showFeed,
    profileView,
    profileReturnTab,
  ]);

  const connectionsCount = connectedIds.length;
  // Непрочитанные беседы: последнее сообщение от собеседника и пришло позже
  // моего последнего прочтения (или я ещё не открывал беседу).
  const myConvUid = auth.currentUser?.uid ?? userId;
  const messagesCount = conversations.filter((conv) => {
    if (!conv.lastMessage?.trim() || !conv.lastMessageAt) return false;
    if (!conv.lastMessageFrom || conv.lastMessageFrom === myConvUid) return false;
    const readAt = conv.lastRead?.[myConvUid];
    return !readAt || conv.lastMessageAt > readAt;
  }).length;
  const ownPosts = getOwnPosts(posts, auth.currentUser?.uid ?? userId ?? 'guest');
  const visiblePosts = posts
    .filter((post) => !hiddenUserIds.has(post.authorId))
    .map(withoutHiddenReplies);
  const postsCount = ownPosts.length;
  const eventsCount = registeredEventIds.length;
  const unreadCount = notifications.filter((n) => !n.read).length;

  if (showSearch) {
    return (
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <GlobalSearchScreen
          posts={visiblePosts}
          authReady={authReady}
          blockedUserIds={Array.from(hiddenUserIds)}
          onBack={() => setShowSearch(false)}
          onOpenJob={(id) => {
            setShowSearch(false);
            openJob(id);
          }}
          onOpenEvent={(id) => {
            setShowSearch(false);
            openEvent(id);
          }}
          onOpenPost={(id) => {
            setShowSearch(false);
            openPost(id);
          }}
          onOpenGuide={(section, item) => {
            setShowSearch(false);
            openGuide(section, item);
          }}
          onOpenMember={(id) => {
            setShowSearch(false);
            openMember(id);
          }}
        />
      </SafeAreaView>
    );
  }

  if (selectedGuide) {
    return (
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <ImmigrationGuideScreen
          section={selectedGuide.section}
          item={selectedGuide.item}
          onBack={() => setSelectedGuide(null)}
        />
      </SafeAreaView>
    );
  }

  if (selectedJob) {
    return (
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <JobDetailScreen
          job={selectedJob}
          onBack={() => setSelectedJobId(null)}
          isSaved={savedJobIds.includes(selectedJob.id)}
          onToggleSave={toggleSaveJob}
        />
      </SafeAreaView>
    );
  }

  if (selectedEvent) {
    return (
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <EventDetailScreen
          event={selectedEvent}
          onBack={() => setSelectedEventId(null)}
          isRegistered={registeredEventIds.includes(selectedEvent.id)}
          onRegister={registerEvent}
        />
      </SafeAreaView>
    );
  }

  if (selectedMember) {
    return (
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <MemberDetailScreen
          member={selectedMember}
          memberPosts={getPostsByAuthorName(posts, selectedMember.name)}
          mutualConnections={getMutualConnections(selectedMember, connectedIds)}
          onBack={() => setSelectedMemberId(null)}
          isConnected={connectedIds.includes(selectedMember.id)}
          onConnect={connectMember}
          onMessage={openMessage}
          onOpenPost={openPost}
          onOpenMember={openMember}
          isBlocked={blockedByMe.includes(selectedMember.id)}
          onBlock={() => handleBlockMember(selectedMember.id)}
          onUnblock={() => handleUnblockMember(selectedMember.id)}
          onReport={() => handleReportMember(selectedMember.id)}
        />
      </SafeAreaView>
    );
  }

  if (selectedPost) {
    return (
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <PostDetailScreen
          post={selectedPost}
          profile={profile}
          userId={userId}
          onBack={() => setSelectedPostId(null)}
          onAddReply={addReply}
        />
      </SafeAreaView>
    );
  }

  if (chatMember) {
    return (
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <ChatScreen
          member={chatMember}
          myName={profile.name}
          userId={userId}
          onBack={() => setSelectedChatMemberId(null)}
          onOpenMember={openMember}
          isBlocked={blockedByMe.includes(chatMember.id)}
          onBlock={() => handleBlockMember(chatMember.id)}
          onUnblock={() => handleUnblockMember(chatMember.id)}
          onReport={() => handleReportMember(chatMember.id)}
        />
      </SafeAreaView>
    );
  }

  const renderProfileContent = () => {
    switch (profileView) {
      case 'saved':
        return (
          <SavedJobsScreen
            savedJobIds={savedJobIds}
            savedPosts={posts.filter((p) => savedPostIds.includes(p.id))}
            onBack={() => setProfileView(null)}
            onSelectJob={openJob}
            onToggleSave={toggleSaveJob}
            onSelectPost={openPost}
            onUnsavePost={toggleSavePost}
          />
        );
      case 'edit':
        return (
          <EditProfileScreen
            profile={profile}
            onBack={() => setProfileView(null)}
            onSave={handleSaveProfile}
          />
        );
      case 'messages':
        return (
          <MessagesScreen
            onBack={profileReturnTab ? closeProfileView : () => setProfileView(null)}
            backLabel={getProfileBackLabel()}
            onOpenChat={openChat}
            onFindPeople={() => handleNavigate('networking')}
            userId={userId}
            connectedIds={connectedIds}
            blockedUserIds={Array.from(hiddenUserIds)}
          />
        );
      case 'connections':
        return (
          <ConnectionsScreen
            connectedIds={connectedIds}
            currentUserId={auth.currentUser?.uid ?? userId}
            onBack={() => setProfileView(null)}
            onOpenMember={openMember}
            onConnect={connectMember}
            onDisconnect={disconnectMember}
            onSearch={searchUsers}
            onMessage={(id) => {
              setProfileView(null);
              openChat(id);
            }}
          />
        );
      case 'checklist':
        return (
          <ChecklistScreen
            checkedIds={checkedChecklistIds}
            onBack={() => setProfileView(null)}
            onToggle={toggleChecklistItem}
            onOpenGuide={openChecklistGuide}
          />
        );
      case 'feed':
        return (
          <FeedScreen
            posts={visiblePosts}
            likedPostIds={likedPostIds}
            userId={userId}
            onBack={closeTagFeed}
            onOpenCreatePost={() => setShowCreatePost(true)}
            onSelectPost={openPost}
            onOpenMember={openMember}
            onOpenOwnProfile={openOwnProfile}
            onToggleLike={toggleLikePost}
            onOpenPostMenu={setMenuPost}
            onRefresh={refreshPosts}
            backLabel={t('backLabel.profile')}
            initialCategory={feedCategory}
            feedTitle={feedCategory === 'Все' ? t('feed.title') : feedCategory}
            feedSubtitle={
              feedCategory === 'Все'
                ? t('feed.subtitle')
                : t('app.feedByTopic', { value: feedCategory })
            }
          />
        );
      case 'events':
        return (
          <MyEventsScreen
            registeredEventIds={registeredEventIds}
            events={events}
            onBack={() => setProfileView(null)}
            onOpenEvent={openEvent}
            onCreateEvent={() => setShowCreateEvent(true)}
          />
        );
      case 'myPosts':
        return (
          <MyPostsScreen
            posts={ownPosts}
            onBack={() => setProfileView(null)}
            onOpenPost={openPost}
            onOpenCreatePost={() => setShowCreatePost(true)}
          />
        );
      case 'notifications':
        return (
          <NotificationsScreen
            onBack={closeNotifications}
            backLabel={t('backLabel.home')}
            items={notifications}
            onOpenItem={openNotificationItem}
            onMarkAllRead={markAllNotificationsRead}
          />
        );
      case 'help':
        return <HelpScreen onBack={() => setProfileView(null)} />;
      case 'blockedUsers':
        return <BlockedUsersScreen blockedIds={blockedByMe} onUnblock={handleUnblockMember} onBack={() => setProfileView('settings')} />;
      case 'settings':
        return (
          <SettingsScreen
            onBack={() => setProfileView(null)}
            settings={settings}
            onUpdateSettings={setSettings}
            onOpenBlockedUsers={() => setProfileView('blockedUsers')}
          />
        );
      default:
        return (
          <ProfileScreen
            profile={profile}
            savedCount={savedJobIds.length}
            unreadCount={unreadCount}
            messagesCount={messagesCount}
            registeredEventsCount={registeredEventIds.length}
            connectionsCount={connectionsCount}
            postsCount={postsCount}
            eventsCount={eventsCount}
            checklistDone={checkedChecklistIds.length}
            checklistTotal={CHECKLIST_ITEMS.length}
            onMenuPress={(view) => {
              if (view === 'feed') {
                openCommunityFeed();
                return;
              }
              openProfileSubview(view);
            }}
            onStatPress={(action) => openProfileSubview(action)}
            onOpenTagFeed={openTagFeed}
            onBack={profileReturnTab ? closeProfileView : undefined}
            backLabel={getProfileBackLabel()}
          />
        );
    }
  };

  const renderContent = () => {
    if (showCreatePost) {
      return (
        <CreatePostScreen
          post={editingPost}
          onBack={closeCreatePost}
          onPublish={editingPost ? handleUpdatePost : handlePublishPost}
        />
      );
    }
    if (showCreateEvent) {
      return (
        <CreateEventScreen
          onBack={closeCreateEvent}
          onPublish={handlePublishEvent}
        />
      );
    }
    if (tab === 'home' && showFeed) {
      return (
        <FeedScreen
          posts={visiblePosts}
          likedPostIds={likedPostIds}
          userId={userId}
          onBack={() => setShowFeed(false)}
          onOpenCreatePost={() => setShowCreatePost(true)}
          onSelectPost={openPost}
          onOpenMember={openMember}
          onOpenOwnProfile={openOwnProfile}
          onToggleLike={toggleLikePost}
          onOpenPostMenu={setMenuPost}
          onRefresh={refreshPosts}
        />
      );
    }
    if (tab === 'home') {
      return (
        <HomeScreen
          profile={profile}
          blockedUserIds={Array.from(hiddenUserIds)}
          posts={visiblePosts}
          userId={userId}
          onOpenFeed={() => setShowFeed(true)}
          onOpenCreatePost={() => setShowCreatePost(true)}
          onOpenPostMenu={setMenuPost}
          onOpenPost={openPost}
          onOpenMember={openMember}
          onOpenOwnProfile={openOwnProfile}
          onOpenSearch={() => setShowSearch(true)}
          onOpenNotifications={openNotifications}
          onOpenMessages={openMessages}
          onToggleLike={toggleLikePost}
          likedPostIds={likedPostIds}
          savedPostIds={savedPostIds}
          onToggleSavePost={toggleSavePost}
          connectedIds={connectedIds}
          onSendPostToFriend={sendPostToFriend}
          unreadCount={unreadCount}
          messagesCount={messagesCount}
        />
      );
    }
    if (tab === 'jobs') {
      return (
        <JobsScreen
          onSelectJob={openJob}
          savedJobIds={savedJobIds}
          onToggleSave={toggleSaveJob}
          onRefresh={() => {}}
        />
      );
    }
    if (tab === 'overview') {
      return (
        <OverviewScreen
          onNavigate={handleTabChange}
          onOpenNotifications={openNotifications}
          onOpenMessages={openMessages}
          unreadCount={unreadCount}
          messagesCount={messagesCount}
        />
      );
    }
    if (tab === 'resources') {
      return <ResourcesScreen onBack={() => handleTabChange('overview')} />;
    }
    if (tab === 'ai') {
      return <AiChatScreen userId={userId} />;
    }
    if (tab === 'networking') {
      return (
        <NetworkingScreen
          onBack={() => handleTabChange('overview')}
          events={events}
          onSelectEvent={openEvent}
          onSelectMember={openMember}
          onCreateEvent={() => setShowCreateEvent(true)}
          connectedIds={connectedIds}
          userId={userId}
          blockedUserIds={Array.from(hiddenUserIds)}
        />
      );
    }
    if (tab === 'profile') {
      return renderProfileContent();
    }
    if (tab === 'immigration') {
      return <ImmigrationScreen onBack={() => handleTabChange('overview')} onSelectGuide={openGuide} onRefresh={() => {}} />;
    }
    return null;
  };

  if (!authReady) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      </SafeAreaView>
    );
  }

  if (!userId && !DEV_MODE_SKIP_AUTH) {
    return null;
  }

  if (!hydrated) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <StatusBar style={colors.statusBar} />
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <StatusBar style={colors.statusBar} />
      <View style={styles.content}>{renderContent()}</View>
      <TabBar active={tab} onChange={handleTabChange} />
      {onboardingReady && showOnboarding ? (
        <OnboardingOverlay onComplete={completeOnboarding} />
      ) : null}
      <PostOptionsMenu
        visible={Boolean(menuPost)}
        onClose={() => setMenuPost(null)}
        onEdit={handleEditPost}
        onDelete={handleDeletePost}
        onReport={handleReportPost}
        isOwn={menuPost ? isOwnPost(menuPost, currentAuthorId) : false}
        onBlockAuthor={
          menuPost?.authorId && !isOwnPost(menuPost, currentAuthorId)
            ? handleBlockPostAuthor
            : undefined
        }
      />
      <ProfileSetupSheet
        profile={profile}
        visible={showProfileSetup}
        onComplete={handleProfileSetupComplete}
      />
      <Modal
        visible={showNotifications}
        animationType="slide"
        onRequestClose={closeNotifications}
      >
        <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.notificationsOverlay, { backgroundColor: colors.background }]}>
          <NotificationsScreen
            onBack={closeNotifications}
            backLabel={t('backLabel.home')}
            items={notifications}
            onOpenItem={openNotificationItem}
            onMarkAllRead={markAllNotificationsRead}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationsOverlay: {
    flex: 1,
  },
});

export default function App() {
  return <AppContent />;
}

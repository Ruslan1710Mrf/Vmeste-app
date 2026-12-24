import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getMemberByAuthorName } from '../data/members';
import { isOwnPost } from '../lib/postUtils';
import { getPostShareUrl } from '../lib/sharePost';
import ShareSheet from '../components/ShareSheet';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import PostPhoto from '../components/PostPhoto';
import AppHeader from '../components/AppHeader';
import { useTheme } from '../lib/ThemeContext';
import { useI18n } from '../lib/i18n';
import { fetchRecentUsers } from '../lib/userProfileService';



function ComposerBar({ styles, profile, onOpenCreatePost, onOpenOwnProfile }) {
  const { t } = useI18n();
  return (
    <View style={styles.composer}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('tabBar.profile')}
        style={({ pressed }) => [styles.composerAvatarPressable, pressed && styles.pressed]}
        onPress={onOpenOwnProfile}
      >
        <Avatar name={profile.name} uri={profile.photoUri} size={36} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.composerPlaceholder')}
        style={({ pressed }) => [styles.composerInputPressable, pressed && styles.pressed]}
        onPress={onOpenCreatePost}
      >
        <Text style={styles.composerPlaceholder} numberOfLines={1} maxFontSizeMultiplier={1.5}>{t('home.composerPlaceholder')}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.createPost')}
        testID="home-create-post"
        style={({ pressed }) => [styles.composerPlus, pressed && styles.pressed]}
        onPress={onOpenCreatePost}
        hitSlop={6}
      >
        <Icon name="plus" size={22} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

function RecentMembers({ styles, userId, blockedUserIds = [], onOpenMember }) {
  const { t } = useI18n();
  const [users, setUsers] = useState([]);
  useEffect(() => {
    let cancelled = false;
    fetchRecentUsers(20).then(result => {
      if (!cancelled) setUsers(result);
    }).catch(() => { if (!cancelled) setUsers([]); });
    return () => { cancelled = true; };
  }, [userId]);
  // Filter at render time so blocking removes a member immediately without refetching.
  const members = users.filter(user => user.uid !== userId && !blockedUserIds.includes(user.uid)).slice(0, 10);
  if (!members.length) return null;
  return <View style={styles.membersSection}>
    <Text style={styles.membersTitle}>{t('home.newMembers')}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.membersRow}>
      {members.map(user => <Pressable key={user.uid} accessibilityRole="button" accessibilityLabel={user.name} onPress={() => onOpenMember(user.uid)} style={({ pressed }) => [styles.member, pressed && styles.pressed]}>
        <Avatar name={user.name} uri={user.photoUri} size={52} />
        <Text numberOfLines={1} style={styles.memberName}>{(user.name || '?').split(/\s+/)[0]}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}

function FeedPost({
  styles,
  post,
  isLiked,
  userId,
  onPress,
  onToggleLike,
  onOpenMenu,
  onOpenAuthor,
  onShare,
  isSaved,
  onToggleSave,
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const replyCount = post.replies?.length ?? 0;
  const likes = (post.likes || 0) + (isLiked ? 1 : 0);
  const cleanName = (post.author || '').replace(/\s*\(вы\)\s*$/, '');
  const displayName = isOwnPost(post, userId) ? `${cleanName} (вы)` : cleanName;

  return (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        <Pressable
          style={({ pressed }) => [styles.postAuthorPressable, pressed && styles.pressed]}
          onPress={() => onOpenAuthor(post)}
        >
          <Avatar name={cleanName} uri={post.authorPhotoUri} size={40} style={{ marginRight: 10 }} />
          <View style={styles.postHeaderInfo}>
            <Text style={styles.postAuthor}>{displayName}</Text>
            <Text style={styles.postMeta}>{[post.city, post.time].filter(Boolean).join(' · ')}</Text>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('home.menu')} style={styles.topAction} onPress={() => onOpenMenu(post)}>
          <Icon name="more" />
        </Pressable>
      </View>

      {post.content ? (
        <Pressable onPress={() => onPress(post.id)}>
          <Text style={styles.postContent}>{post.content}</Text>
        </Pressable>
      ) : null}
      {post.imageUri ? <PostPhoto uri={post.imageUri} style={styles.postImage} minRatio={0.75} /> : null}

      <View style={styles.postActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: isLiked }}
          accessibilityLabel={`${t('home.like')}: ${likes}`}
          hitSlop={4}
          style={({ pressed }) => [styles.postAction, pressed && styles.pressed]}
          onPress={() => onToggleLike(post.id)}
        >
          <Icon name="heart" size={22} color={isLiked ? colors.accent : colors.text} filled={isLiked} />
          {likes > 0 ? <Text style={styles.postActionText} maxFontSizeMultiplier={1.4}>{likes}</Text> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('home.comments')}: ${replyCount}`}
          hitSlop={4}
          style={({ pressed }) => [styles.postAction, pressed && styles.pressed]}
          onPress={() => onPress(post.id)}
        >
          <Icon name="message" size={22} color={colors.text} />
          {replyCount > 0 ? <Text style={styles.postActionText} maxFontSizeMultiplier={1.4}>{replyCount}</Text> : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.share')}
          hitSlop={4}
          style={({ pressed }) => [styles.postAction, pressed && styles.pressed]}
          onPress={() => onShare(post)}
        >
          <Icon name="send" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.postActionsSpacer} />
        {!!onToggleSave && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: !!isSaved }}
            accessibilityLabel={t('home.save')}
            hitSlop={4}
            style={({ pressed }) => [styles.postAction, pressed && styles.pressed]}
            onPress={() => onToggleSave(post.id)}
          >
            <Icon name="bookmark" size={22} color={isSaved ? colors.accent : colors.text} filled={isSaved} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function HomeScreen({
  profile,
  posts,
  userId,
  onOpenFeed,
  onOpenCreatePost,
  onOpenPostMenu,
  onOpenPost,
  onOpenMember,
  onOpenOwnProfile,
  onOpenSearch,
  onOpenNotifications,
  onOpenMessages,
  onToggleLike,
  likedPostIds = [],
  savedPostIds = [],
  onToggleSavePost,
  connectedIds = [],
  onSendPostToFriend,
  blockedUserIds = [],
  unreadCount,
  messagesCount,
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useMemo(() => createHomeStyles(colors), [colors]);


  const [sharingPost, setSharingPost] = useState(null);

  const handleSharePost = (post) => {
    setSharingPost(post);
  };

  const closeSharePost = () => {
    setSharingPost(null);
  };

  const handleOpenAuthor = (post) => {
    if (isOwnPost(post, userId)) {
      onOpenOwnProfile?.();
      return;
    }
    if (post.authorId) {
      onOpenMember(post.authorId);
      return;
    }
    const member = getMemberByAuthorName(post.author);
    if (member) onOpenMember(member.id);
  };

  return (
    <View style={styles.screen}>
      <AppHeader
        onOpenSearch={onOpenSearch}
        onOpenMessages={onOpenMessages}
        onOpenNotifications={onOpenNotifications}
        unreadCount={unreadCount}
        messagesCount={messagesCount}
      />

      <ScrollView
        style={styles.feed}
        contentContainerStyle={styles.feedContent}
        showsVerticalScrollIndicator={false}
      >
        <ComposerBar
          styles={styles}
          profile={profile}
          onOpenCreatePost={onOpenCreatePost}
          onOpenOwnProfile={onOpenOwnProfile}
        />
        <RecentMembers styles={styles} userId={userId} blockedUserIds={blockedUserIds} onOpenMember={onOpenMember} />

        {posts.map((post) => (
          <FeedPost
            key={post.id}
            styles={styles}
            post={post}
            isLiked={likedPostIds.includes(post.id)}
            isSaved={savedPostIds.includes(post.id)}
            onToggleSave={onToggleSavePost}
            userId={userId}
            onPress={onOpenPost}
            onToggleLike={onToggleLike}
            onOpenMenu={onOpenPostMenu}
            onOpenAuthor={handleOpenAuthor}
            onShare={handleSharePost}
          />
        ))}
      </ScrollView>
      <ShareSheet
        visible={!!sharingPost}
        onClose={closeSharePost}
        post={sharingPost}
        url={sharingPost ? getPostShareUrl(sharingPost.id) : ''}
        connectedIds={connectedIds}
        onSendToFriend={onSendPostToFriend}
      />
    </View>
  );
}

function createHomeStyles(colors) {
  return StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  screenTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.text,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  topAction: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topActionIcon: {
    fontSize: 20,
    color: colors.text,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: colors.badge,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  feed: {
    flex: 1,
  },
  feedContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingBottom: 16,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginTop: 6,
    marginBottom: 4,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  composerAvatarPressable: {
    borderRadius: 18,
  },
  composerInputPressable: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  composerPlaceholder: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  composerPlus: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  membersSection: { paddingVertical: 16 },
  membersTitle: { fontSize: 16, fontWeight: '600', color: colors.text, paddingHorizontal: 16, marginBottom: 14 },
  membersRow: { paddingHorizontal: 12, gap: 10 },
  member: { alignItems: 'center', width: 68, gap: 8 },
  memberName: { fontSize: 12, color: colors.text, maxWidth: 68 },
  feedDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginBottom: 4,
  },
  postCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    marginHorizontal: 12,
    marginBottom: 12,
    paddingTop: 14,
    paddingBottom: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  postAuthorPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  postAvatarText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  postHeaderInfo: {
    flex: 1,
  },
  postAuthor: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  postMeta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 1,
  },
  postMenu: {
    fontSize: 16,
    color: colors.textSecondary,
    letterSpacing: 1,
  },
  postContent: {
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  postImage: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 4,
  },
  postActionsSpacer: { flex: 1 },
  postAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 8,
  },
  postActionText: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.text,
  },
  pressed: {
    opacity: 0.6,
  },
  });
}

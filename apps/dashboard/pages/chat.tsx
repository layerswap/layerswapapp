import ChatPage from '@/components/pages-components/chat';
import { withPageLayout } from '@/lib/withPageLayout';

// The public "Chat with us" link. proxy.ts sends a signed-out visitor to sign in (or sign up) first and
// back here afterwards; this page then finds or creates their organization and opens its Telegram group.
export default withPageLayout(ChatPage, { hideNavbar: true });

import { router } from 'expo-router';

import { Tour } from '@/components/Tour';

export default function TourScreen() {
  return <Tour doneLabel="とじる" onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}

import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Auth is a linear flow, so screens push rather than modal in.
        animation: 'slide_from_right',
      }}
    />
  );
}

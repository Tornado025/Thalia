import { NotoSansKannada_400Regular, NotoSansKannada_600SemiBold } from '@expo-google-fonts/noto-sans-kannada'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'

import { getDb } from '@/db/client'
import { color } from '@/ui/theme'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    InriaSans_400Regular: require('../assets/fonts/InriaSans_400Regular.ttf'),
    InriaSans_700Bold: require('../assets/fonts/InriaSans_700Bold.ttf'),
    NotoSansKannada_400Regular, NotoSansKannada_600SemiBold,
  })
  const [dbReady, setDbReady] = useState(false)

  useEffect(() => {
    getDb().then(() => setDbReady(true))
  }, [])

  const ready = (fontsLoaded || !!fontError) && dbReady
  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="models" />
        <Stack.Screen name="recording" options={{ presentation: 'fullScreenModal', contentStyle: { backgroundColor: color.dBg } }} />
        <Stack.Screen name="transcript/[id]" />
        <Stack.Screen name="compare" />
        <Stack.Screen name="demos" />
        <Stack.Screen name="benchmark" />
      </Stack>
    </GestureHandlerRootView>
  )
}

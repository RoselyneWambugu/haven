export const Platform = { OS: 'web' }
/** Remembers the addresses the app asked to open, so tests can check them. */
export const Linking = {
  opened: [] as string[],
  openURL: async (url: string): Promise<void> => {
    Linking.opened.push(url)
  },
}

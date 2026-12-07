import { resolveStored, toStored } from '../src/audio/docPath'

const OLD = 'file:///var/mobile/Containers/Data/Application/AAAA-1111/Documents/'
const NEW = 'file:///var/mobile/Containers/Data/Application/BBBB-2222/Documents/'

describe('stored audio paths', () => {
  it('stores paths inside the documents dir as relative', () => {
    expect(toStored(NEW, `${NEW}recordings/x.wav`)).toBe('recordings/x.wav')
    expect(toStored(NEW, 'file:///tmp/y.wav')).toBe('file:///tmp/y.wav')
  })

  it('resolves relative paths against the current documents dir', () => {
    expect(resolveStored(NEW, 'demos/demo-a.wav')).toBe(`${NEW}demos/demo-a.wav`)
  })

  it('re-roots absolute iOS paths from an older install', () => {
    expect(resolveStored(NEW, `${OLD}recordings/x.wav`)).toBe(`${NEW}recordings/x.wav`)
  })

  it('leaves other absolute URIs alone (Android, web preview)', () => {
    const android = 'file:///data/user/0/in.rvce.thalia/files/recordings/x.wav'
    expect(resolveStored('file:///data/user/0/in.rvce.thalia/files/', android)).toBe(android)
    expect(resolveStored(NEW, 'web-preview://recordings/x.wav')).toBe('web-preview://recordings/x.wav')
  })
})

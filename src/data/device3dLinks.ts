/**
 * Verified external links to Cisco's official 3D / BIM viewers and
 * Cisco Workspace Designer (link-out only — zero third-party asset redistribution).
 */
import type { Device } from './types'

const BIM_BASE = 'https://www.bimobject.com/en/cisco/product/'
export const CISCO_BIM_CATALOG_URL = 'https://www.bimobject.com/en/cisco'
export const CISCO_WORKSPACE_DESIGNER_URL = 'https://designer.cisco.com/'

export const DEVICE_OFFICIAL_3D_URLS: Record<string, string> = {
  'room-bar': `${BIM_BASE}cisco-webex-room-bar`,
  'room-bar-byod': `${BIM_BASE}cisco-webex-room-bar`,
  'room-bar-pro': `${BIM_BASE}cisco-webex-room-bar-pro`,
  'board-pro-g3-55': `${BIM_BASE}cisco-board-pro-55`,
  'board-pro-g3-75': `${BIM_BASE}cisco-board-pro-75`,
  'room-kit-eqx': `${BIM_BASE}Cisco-Room-Kit-EQX`,
  desk: `${BIM_BASE}cisco-webex-desk`,
  'desk-pro-g2': `${BIM_BASE}cisco-webex-desk-pro`,
  'room-navigator-table': `${BIM_BASE}cisco-webex-room-navigator-table`,
  'room-navigator-wall': `${BIM_BASE}cisco-webex-room-navigator-table`,
  'table-mic-pro': `${BIM_BASE}cisco-webex-table-microphone-pro`,
  'table-mic': `${BIM_BASE}cisco-webex-table-microphone-pro`,
  'ceiling-mic-pro': `${BIM_BASE}cisco-ceiling-mic-pro`,
  'ceiling-mic': `${BIM_BASE}cisco-ceiling-mic-pro`,
}

export interface Official3DLink {
  label: string
  url: string
  title: string
}

export function deviceOfficial3DLinks(device: Device): Official3DLink[] {
  if (device.vendorId !== 'cisco') return []
  const links: Official3DLink[] = []
  const bimUrl = DEVICE_OFFICIAL_3D_URLS[device.id]
  if (bimUrl) {
    links.push({
      label: 'Official 3D / CAD ↗',
      url: bimUrl,
      title: `View official Cisco 3D / BIM object for ${device.name} on BIMobject`,
    })
  }
  if (
    device.category === 'room' ||
    device.category === 'desk' ||
    device.category === 'camera' ||
    device.category === 'peripheral'
  ) {
    links.push({
      label: '3D Room Designer ↗',
      url: CISCO_WORKSPACE_DESIGNER_URL,
      title: 'Explore Cisco Collaboration devices in 3D rooms via Cisco Workspace Designer',
    })
  }
  return links
}

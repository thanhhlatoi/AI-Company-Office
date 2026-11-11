import { z } from 'zod'
import { DeviceEventSchema, DeviceSchema, NetworkLinkSchema } from '../types'
import { request } from './http'

export const listDevices = (signal?: AbortSignal) => request('GET', '/devices', z.array(DeviceSchema), undefined, signal)
export const listDeviceEvents = (id: string) => request('GET', `/devices/${id}/events`, z.array(DeviceEventSchema))
export const getNetworkTopology = (signal?: AbortSignal) => request('GET', '/network/topology', z.array(NetworkLinkSchema), undefined, signal)

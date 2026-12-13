import type { PublicStorageAdapter } from '../storage-adapter'
import type { StorageAdapter }       from '../storage-adapter'

export type StorageOptions = {
  private?: StorageAdapter
  public?: PublicStorageAdapter
}

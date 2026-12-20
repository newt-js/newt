import type { ModuleNames } from '../../../names/names'

export function indexTs({ folder, type }: ModuleNames): string {
  return `export type { ${type}_Module } from './${folder}.module'
export type { ${type}CreateInput, ${type}DTO, ${type}Filter, ${type}Sort } from './${folder}.contract'
export { ${type}NotFound } from './errors/${folder}-not-found'
`
}

export function indexErrorLine(errorType: string, errorFolder: string): string {
  return `export { ${errorType} } from './errors/${errorFolder}'`
}

export function indexTypeLine(dto: string, folder: string): string {
  return `export type { ${dto} } from './${folder}.contract'`
}

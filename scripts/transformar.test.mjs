import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alinear, cerrar, movil12, periodo, sumarProvincias } from './transformar.mjs'

const serie = (variable, codigo, vals) => ({ Nombre: codigo, MetaData: [{ T3_Variable: variable, Codigo: codigo }],
  Data: vals.map((Valor, i) => ({ Valor, Anyo: 2020 + i, T3_Periodo: 'A', Fecha: Date.UTC(2020 + i, 0, 1) })) })

test('periodos legibles', () => {
  assert.equal(periodo(2026, 'M11'), 'nov 2026')
  assert.equal(periodo(2026, 'T3'), '3.º trim. 2026')
  assert.equal(periodo(2025, 'A'), '2025')
})
test('si el dato nacional sale antes, se usa el último periodo común', () => {
  const s = alinear([serie('Total Nacional', '00', [1, 2, 3]), serie('Comunidades y Ciudades Autónomas', '01', [4, 5])], 'ccaa')
  assert.equal(s.periodos[s.ultimo], '2021')
  assert.deepEqual(s.espana, [1, 2])
})
test('las comunidades de una provincia valen también como provincia', () => {
  const s = alinear([serie('Provincias', '08', [1]), serie('Comunidades y Ciudades Autónomas', '13', [9]), serie('Comunidades y Ciudades Autónomas', '09', [7])], 'provincia')
  assert.deepEqual(s.valores, { '08': [1], 28: [9] })
})
test('dos series para un territorio es un error, no se elige una en silencio', () => {
  assert.throws(() => alinear([serie('Provincias', '08', [1]), serie('Provincias', '08', [2])], 'provincia'))
})
test('no se suma una comunidad si le falta una provincia', () => {
  const s = sumarProvincias(cerrar({ periodos: ['a'], espana: [9], valores: { '06': [1], 10: [2], '08': [5] } }))
  assert.deepEqual(s.valores, { 11: [3] })
})
test('suma móvil de 12 meses con huecos', () => {
  const s = movil12(cerrar({ periodos: Array.from({ length: 13 }, (_, i) => `${i}`), espana: Array(13).fill(1), valores: { '01': Array(13).fill(2) } }))
  assert.deepEqual(s.valores['01'], [24, 24])
})

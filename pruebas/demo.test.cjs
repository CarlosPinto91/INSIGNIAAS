const { test } = require('node:test');
const assert = require('node:assert/strict');
const { inicio, resumen, preparar, confirmar } = require('../demo/modelo.js');

test('El numerador excluye la colonización y la clasificación pendiente', () => {
  const datos = resumen(inicio());
  assert.equal(datos.dentro.filter(Boolean).length, 6);
  assert.equal(datos.infecciones, 4);
  assert.equal(datos.expuestos, 40);
  assert.equal(datos.porcentaje, 10);
});

test('Cada subgrupo conserva sus recuentos y carece de denominador propio', () => {
  for (const grupo of ['mayores', 'menores']) {
    const datos = resumen(inicio(), grupo);
    assert.equal(datos.dentro.filter(Boolean).length, 3);
    assert.equal(datos.infecciones, 2);
    assert.equal(datos.expuestos, null);
    assert.equal(datos.porcentaje, null);
  }
});

test('Una persona de 60 años pertenece al grupo de 60 o más', () => {
  const datos = inicio();
  datos.registros[0].edad = 60;
  assert.equal(resumen(datos, 'mayores').infecciones, 3);
  assert.equal(resumen(datos, 'menores').infecciones, 1);
});

test('Un total oculto, vacío, no entero o no positivo nunca da 0 %', () => {
  assert.equal(resumen(inicio(), 'todos', false).porcentaje, null);
  for (const expuestos of [null, undefined, 0, -1, 2.5, '40', NaN, Infinity]) {
    const datos = resumen({ ...inicio(), expuestos });
    assert.equal(datos.infecciones, 4);
    assert.equal(datos.porcentaje, null);
  }
});

test('Cero infecciones con un denominador válido sí da 0 %', () => {
  const datos = inicio();
  datos.registros = datos.registros.filter(fila => fila.estado !== 'Infección');
  assert.equal(resumen(datos).porcentaje, 0);
});

test('La propuesta y la revisión confirmada están aisladas de la original', () => {
  const base = inicio();
  const b = preparar(base, 'B');
  const nueva = confirmar(base, b).actual;
  b.propuesta.registros[5].estado = 'Colonización';
  assert.equal(resumen(base).infecciones, 4);
  assert.equal(resumen(nueva).infecciones, 5);
  assert.equal(confirmar(nueva, b).codigo, 409);
});

for (const [primera, segunda, intermedia] of [['A', 'B', 8], ['B', 'A', 12.5]]) {
  test(primera + ' gana, ' + segunda + ' recibe 409 y un reintento conserva ambos cambios', () => {
    const base = inicio();
    const una = preparar(base, primera);
    const otra = preparar(base, segunda);
    const guardado = confirmar(base, una);
    assert.equal(guardado.codigo, 200);
    assert.equal(guardado.actual.revision, 8);
    assert.equal(resumen(guardado.actual).porcentaje, intermedia);
    const conflicto = confirmar(guardado.actual, otra);
    assert.equal(conflicto.codigo, 409);
    assert.strictEqual(conflicto.actual, guardado.actual);
    assert.equal(resumen(conflicto.actual).porcentaje, intermedia);
    const reintento = preparar(conflicto.actual, segunda);
    const fin = confirmar(conflicto.actual, reintento);
    assert.equal(fin.codigo, 200);
    assert.equal(fin.actual.revision, 9);
    assert.equal(fin.actual.expuestos, 50);
    assert.equal(resumen(fin.actual).infecciones, 5);
    assert.equal(resumen(fin.actual).porcentaje, 10);
    assert.equal(resumen(fin.actual, 'mayores').porcentaje, null);
  });
}

test('Los grupos y cambios no definidos se rechazan', () => {
  assert.throws(() => preparar(inicio(), 'C'), RangeError);
  assert.throws(() => resumen(inicio(), 'otro'), RangeError);
});

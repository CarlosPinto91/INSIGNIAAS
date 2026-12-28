// Modelo didáctico independiente. Todos los valores se inventaron para este ejercicio.
const simulador = (() => {
  function inicio() {
    return {
      revision: 7,
      expuestos: 40,
      registros: [
        { edad: 36, estado: 'Infección' },
        { edad: 68, estado: 'Infección' },
        { edad: 48, estado: 'Infección' },
        { edad: 71, estado: 'Infección' },
        { edad: 65, estado: 'Colonización' },
        { edad: 54, estado: 'Pendiente' },
      ],
    };
  }

  const grupos = {
    todos: () => true,
    mayores: fila => fila.edad >= 60,
    menores: fila => fila.edad < 60,
  };

  function resumen(expediente, grupo = 'todos', mostrarTotal = true) {
    if (!Object.hasOwn(grupos, grupo)) throw new RangeError('Grupo desconocido');
    const dentro = expediente.registros.map(grupos[grupo]);
    const infecciones = expediente.registros.filter(
      (fila, i) => dentro[i] && fila.estado === 'Infección'
    ).length;

    // La única población expuesta conocida en este ejercicio es la del brote completo.
    const total = expediente.expuestos;
    const baseValida = grupo === 'todos' && mostrarTotal && Number.isSafeInteger(total) && total > 0;
    return {
      dentro,
      infecciones,
      expuestos: baseValida ? total : null,
      porcentaje: baseValida ? 100 * infecciones / total : null,
    };
  }

  // Cada petición prepara una propuesta desde la revisión que leyó al comenzar.
  function preparar(base, cambio) {
    const propuesta = structuredClone(base);
    if (cambio === 'A') {
      propuesta.expuestos = 50;
    } else if (cambio === 'B') {
      propuesta.registros[5].estado = 'Infección';
    } else {
      throw new RangeError('Cambio desconocido');
    }
    return { leida: base.revision, propuesta };
  }

  // Un solo paso síncrono en memoria representa la comparación y el cambio del puntero.
  function confirmar(actual, solicitud) {
    if (solicitud.leida !== actual.revision) return { codigo: 409, actual };
    const siguiente = structuredClone(solicitud.propuesta);
    siguiente.revision = actual.revision + 1;
    return { codigo: 200, actual: siguiente };
  }

  return { inicio, resumen, preparar, confirmar };
})();

if (typeof module !== 'undefined') module.exports = simulador;

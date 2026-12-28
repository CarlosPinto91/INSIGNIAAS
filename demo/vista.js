(() => {
  const buscar = selector => document.querySelector(selector);
  const escribir = (id, valor) => { document.getElementById(id).textContent = valor; };
  const vistas = document.querySelectorAll('[data-vista]');
  const botones = document.querySelectorAll('[data-cambio]');
  const ocultar = buscar('#ocultar');
  const lista = buscar('#registros');
  const plantilla = buscar('#cama');
  const historial = buscar('#historial');
  const formato = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
  let expediente, pendientes;

  function mostrarTasa() {
    const grupo = buscar('input[name="edad"]:checked').value;
    const { dentro, infecciones, expuestos, porcentaje } =
      simulador.resumen(expediente, grupo, !ocultar.checked);
    lista.replaceChildren();
    expediente.registros.forEach(({ edad, estado }, indice) => {
      const fila = plantilla.content.firstElementChild.cloneNode(true);
      fila.querySelector('b').textContent = edad + ' años';
      fila.querySelector('span').textContent = estado;
      fila.dataset.estado = estado;
      if (!dentro[indice]) {
        fila.classList.add('fuera');
        fila.setAttribute('aria-label', edad + ' años · ' + estado + ' · fuera de la selección');
      }
      lista.append(fila);
    });

    escribir('incluidos', dentro.filter(Boolean).length + ' de ' + dentro.length + ' registros');
    escribir('tasa', porcentaje === null ? 'Sin tasa' : formato.format(porcentaje) + ' %');
    escribir('calculo', infecciones + (infecciones === 1 ? ' infección' : ' infecciones') +
      (expuestos === null ? ' en la selección' : ' / ' + expuestos + ' expuestos'));
    if (grupo !== 'todos') {
      escribir('motivo', (ocultar.checked ? '' : 'Los ' + expediente.expuestos + ' expuestos corresponden al brote completo. ') +
        'Se desconoce cuántas personas de este grupo de edad estuvieron expuestas.');
    } else if (porcentaje === null) {
      escribir('motivo', 'Falta el total de personas expuestas. El recuento sigue disponible y la tasa queda sin calcular.');
    } else {
      escribir('motivo', 'Conocemos el total de personas expuestas en el brote. ¿Qué cambia si seleccionas solo a quienes tienen 60 años o más?');
    }
  }

  function mostrarRevision(texto) {
    const datos = simulador.resumen(expediente);
    escribir('revision', 'Rev. ' + expediente.revision);
    escribir('vigente', datos.infecciones + ' infecciones / ' + datos.expuestos + ' expuestos');
    escribir('mensaje', texto);
  }

  function guardar(boton) {
    const clave = boton.dataset.cambio;
    const leida = pendientes[clave].leida;
    const resultado = simulador.confirmar(expediente, pendientes[clave]);
    expediente = resultado.actual;
    const evento = document.createElement('li');
    historial.append(evento);
    if (resultado.codigo === 409) {
      evento.textContent = clave + ' · HTTP 409 · La revisión ' + leida + ' ya cambió.';
      evento.className = 'conflicto';
      // El ejercicio propone volver a aplicar SOLO el cambio pendiente sobre la nueva base.
      pendientes[clave] = simulador.preparar(expediente, clave);
      boton.textContent = 'Reintentar ' + clave;
      mostrarRevision('Conflicto HTTP 409. El primer cambio sigue vigente. Al reintentar, se aplicará el cambio ' + clave + ' sobre esta revisión.');
    } else {
      evento.textContent = clave + ' · Guardado · Revisión ' + leida + ' a ' + expediente.revision + '.';
      boton.textContent = clave + ' guardado';
      boton.disabled = true;
      const otro = [...botones].find(b => !b.disabled);
      mostrarRevision(otro
        ? 'Se confirmó el cambio ' + clave + '. Prueba a guardar la otra solicitud, que todavía trabaja con la revisión 7.'
        : 'Ambos cambios quedaron registrados. Vuelve a «Tasa de ataque» para comprobar el nuevo numerador y el nuevo denominador.');
      (otro || buscar('[data-vista="indicadores"]')).focus({ preventScroll: true });
      mostrarTasa();
    }
  }

  function reiniciar() {
    expediente = simulador.inicio();
    pendientes = {};
    for (const boton of botones) {
      const clave = boton.dataset.cambio;
      pendientes[clave] = simulador.preparar(expediente, clave);
      boton.disabled = false;
      boton.textContent = 'Guardar ' + clave;
    }
    historial.replaceChildren();
    buscar('[value="todos"]').checked = true;
    ocultar.checked = false;
    mostrarTasa();
    mostrarRevision('Las dos solicitudes parten de esta copia. Solo la primera puede confirmarse sobre la revisión 7.');
  }

  for (const boton of vistas) {
    boton.addEventListener('click', () => {
      for (const opcion of vistas) {
        opcion.setAttribute('aria-pressed', String(boton === opcion));
        document.getElementById(opcion.dataset.vista).hidden = boton !== opcion;
      }
    });
  }
  for (const boton of botones) boton.addEventListener('click', () => guardar(boton));
  buscar('#indicadores').addEventListener('change', mostrarTasa);
  buscar('#reiniciar').addEventListener('click', reiniciar);
  reiniciar();
})();

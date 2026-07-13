// --- CONEXIÓN WEBSOCKET ---
// En desarrollo (mismo host), BACKEND_HOST es null → se usa el host de la página.
// En producción, BACKEND_HOST apunta al backend desplegado en Render.
const backendHost = window.BACKEND_HOST || window.location.host;
const wsProtocol = (window.location.protocol === 'https:' || backendHost.includes('onrender.com')) ? 'wss://' : 'ws://';
const socket = new WebSocket(wsProtocol + backendHost);

// Variables de control locales
let miTurno = false;
let indexComodinPendiente = null;

// --- ENVIAR EVENTOS AL SERVIDOR ---
document.getElementById('btn-join').addEventListener('click', () => {
    const name = document.getElementById('username-input').value.trim();
    socket.send(JSON.stringify({ type: 'joinGame', data: name }));
});

document.getElementById('deck').addEventListener('click', () => {
    if (miTurno) socket.send(JSON.stringify({ type: 'drawCard' }));
});

document.getElementById('btn-cantar-uno').addEventListener('click', () => {
    socket.send(JSON.stringify({ type: 'cantarUno' }));
});

document.getElementById('btn-cantar-corte').addEventListener('click', () => {
    socket.send(JSON.stringify({ type: 'cantarCorte' }));
});

document.getElementById('btn-popup-accept').addEventListener('click', () => {
    document.getElementById('popup-modal').classList.add('hidden');
    socket.send(JSON.stringify({ type: 'resolvePopup' }));
});

// --- RECIBIR EVENTOS DEL SERVIDOR ---
socket.onmessage = (event) => {
    const { type, data } = JSON.parse(event.data);

    if (type === 'waitingRoom') {
        document.getElementById('setup-screen').classList.add('hidden');
        document.getElementById('waiting-screen').classList.remove('hidden');
        const list = document.getElementById('players-list');
        list.innerHTML = data.map(name => `<li>👤 ${name}</li>`).join('');
    }

    if (type === 'gameState') {
        document.getElementById('setup-screen').classList.add('hidden');
        document.getElementById('waiting-screen').classList.add('hidden');
        document.getElementById('game-screen').classList.remove('hidden');

        miTurno = data.isMyTurn;

        // Actualizar info de cabecera
        document.getElementById('info-direction').innerText = data.direction;
        document.getElementById('info-turn-name').innerText = data.currentTurnName;
        document.getElementById('info-my-turn').innerText = miTurno ? "¡SÍ, TE TOCA!" : "No";
        document.getElementById('info-my-turn').style.color = miTurno ? "#55aa55" : "#ff5555";
        
        if (data.log) document.getElementById('action-log').innerText = data.log;

        // Renderizar la carta del centro de la mesa
        const topCardDiv = document.getElementById('top-card');
        topCardDiv.className = `carta color-${data.topCard.color}`;
        topCardDiv.innerText = data.topCard.value;

        // Renderizar tu mano de cartas
        const handDiv = document.getElementById('my-hand');
        handDiv.innerHTML = '';
        data.hand.forEach((card, index) => {
            const cardElement = document.createElement('div');
            cardElement.className = `carta color-${card.color} ${miTurno ? 'clickable' : ''}`;
            cardElement.innerText = card.value;
            
            if (miTurno) {
                cardElement.addEventListener('click', () => intentarJugarCarta(index, card));
            }
            handDiv.appendChild(cardElement);
        });

        // Mostrar/ocultar botonera de UNO y Corte globales
        const botoneraUno = document.getElementById('uno-buttons');
        if (data.mostrarBotoneraUno) {
            botoneraUno.classList.remove('hidden');
        } else {
            botoneraUno.classList.add('hidden');
        }
    }

    if (type === 'showPopup') {
        document.getElementById('popup-message').innerText = data;
        document.getElementById('popup-modal').classList.remove('hidden');
    }

    if (type === 'errorMsg') {
        alert(`⚠️ Error: ${data}`);
    }

    if (type === 'gameOver') {
        alert(`🎉 ¡FIN DEL JUEGO!\n${data}`);
        location.reload();
    }
};

// --- LÓGICA INTERNA DE JUEGO ---
function intentarJugarCarta(index, card) {
    if (!miTurno) return;

    // Si es un comodín negro, primero abrimos el modal para elegir color
    if (card.color === 'Comodín') {
        indexComodinPendiente = index;
        document.getElementById('color-modal').classList.remove('hidden');
    } else {
        // Si es carta normal, la enviamos directo
        socket.send(JSON.stringify({
            type: 'playCard',
            data: { index: index }
        }));
    }
}

function selectColor(color) {
    document.getElementById('color-modal').classList.add('hidden');
    if (indexComodinPendiente !== null) {
        socket.send(JSON.stringify({
            type: 'playCard',
            data: { index: indexComodinPendiente, chosenColor: color }
        }));
        indexComodinPendiente = null;
    }
}
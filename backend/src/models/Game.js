const mongoose = require('mongoose');

const moveSchema = new mongoose.Schema({
  from: {
    type: String,
    required: true,
    match: /^[a-h][1-8]$/,
  },
  to: {
    type: String,
    required: true,
    match: /^[a-h][1-8]$/,
  },
  color: {
    type: String,
    enum: ['w', 'b'],
    required: true,
  },
  piece: {
    type: String,
    enum: ['p', 'n', 'b', 'r', 'q', 'k'],
    required: true,
  },
  san: {
    type: String,
    required: true,
  },
  flags: String,
  captured: {
    type: String,
    enum: ['p', 'n', 'b', 'r', 'q', 'k'],
  },
  promotion: {
    type: String,
    enum: ['n', 'b', 'r', 'q'],
  },
}, { _id: false });

const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const gameSchema = new mongoose.Schema({
  whitePlayer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required() {
      return this.gameMode === 'Multiplayer' || this.computerColor !== 'w';
    },
  },
  blackPlayer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    required() {
      return this.gameMode === 'Multiplayer' && this.roomState === 'Playing';
    },
  },
  gameMode: {
    type: String,
    enum: ['Computer', 'Multiplayer'],
    required: true,
  },
  computerColor: {
    type: String,
    enum: ['w', 'b'],
    required() {
      return this.gameMode === 'Computer' && this.status !== 'Expired';
    },
  },
  moves: {
    type: [moveSchema],
    default: [],
  },
  status: {
    type: String,
    enum: ['Active', 'Completed', 'Expired'],
    default: 'Active',
    required: true,
  },
  roomCode: {
    type: String,
    trim: true,
    uppercase: true,
    minlength: 6,
    maxlength: 6,
    match: /^[A-HJ-NP-Z2-9]{6}$/,
    required() {
      return this.roomActive;
    },
  },
  roomActive: {
    type: Boolean,
    default: false,
  },
  roomState: {
    type: String,
    enum: ['Waiting', 'Playing', 'Completed', 'Expired'],
  },
  timeControl: {
    type: String,
    enum: ['5+0', '10+0', '15+10'],
  },
  fen: {
    type: String,
    default: STARTING_FEN,
  },
  expiresAt: Date,
  winner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  result: {
    type: String,
    enum: ['WhiteWin', 'BlackWin', 'Draw'],
    required() {
      return this.status === 'Completed';
    },
  },
  endReason: {
    type: String,
    enum: ['checkmate', 'draw', 'resignation', 'disconnect', 'abandoned', 'expired'],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  completedAt: {
    type: Date,
    required() {
      return this.status === 'Completed';
    },
  },
});

gameSchema.index({ whitePlayer: 1, createdAt: -1 });
gameSchema.index({ blackPlayer: 1, createdAt: -1 });
gameSchema.index(
  { roomCode: 1 },
  { unique: true, partialFilterExpression: { roomActive: true } },
);

module.exports = mongoose.models.Game || mongoose.model('Game', gameSchema);

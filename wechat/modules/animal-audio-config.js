'use strict';

const animalAudio = Object.freeze({
  variants: ['', '-ask', '-soft'],
  callGain: 0.60,
  stationGain: 0.70,
  captionFloorMs: 2400,
  captionLeadMs: 650,
  captionPerCharMs: 165,
  captionTailMs: 220,
  sampleRate: 24000,
  bitrate: '48k',
  bellHz: [587.33, 783.99],
  replyGapMs: 125,
  recordings: {
    red: {
      name: '红狐', file: 'fox.mp3', band: [350, 5600], rms: 0.19,
      takes: [[0.62, 1.18], [7.59, 8.14], [2.35, 2.76]],
      artist: 'NPS / Shan Burson', license: 'Public domain',
      source: 'https://www.nps.gov/yell/learn/photosmultimedia/sounds-redfox.htm'
    },
    blue: {
      name: '蓝熊', file: 'bear.mp3', band: [85, 3100], rms: 0.245,
      takes: [[16.23, 17.17], [66.24, 67.36], [44.10, 44.92]],
      artist: 'NPS / Dan Bergum', license: 'Public domain',
      source: 'https://www.nps.gov/yell/learn/photosmultimedia/grizzlysounds.htm'
    },
    yellow: {
      name: '黄兔', file: 'rabbit-adult.mp3', band: [145, 4500], rms: 0.185,
      takes: [[0.63, 0.97], [4.88, 5.52], [1.68, 2.03]],
      artist: 'kessir', license: 'https://creativecommons.org/publicdomain/zero/1.0/',
      source: 'https://freesound.org/people/kessir/sounds/372076/'
    },
    green: {
      name: '绿水豚', file: 'cap2.mp3', band: [680, 5100], rms: 0.15,
      takes: [[5.46, 5.87], [8.91, 9.28], [5.50, 5.78]],
      artist: 'Stan Rullman', license: 'https://creativecommons.org/licenses/by/4.0/',
      source: 'https://www.inaturalist.org/observations/90187694'
    },
    purple: {
      name: '紫猫头鹰', file: 'owl.mp3', band: [260, 3100], rms: 0.175,
      takes: [[1.84, 2.69], [3.82, 4.51], [0.38, 0.92]],
      artist: 'NPS', license: 'Public domain',
      source: 'https://www.nps.gov/subjects/sound/sounds-spotted-owl.htm'
    }
  },
  stationCalls: {
    morning: ['red'], board: ['yellow'], full: ['blue'],
    red: ['red-ask'], blue: ['blue-soft'], yellow: ['yellow-ask'], green: ['green'],
    double: ['blue-ask', 'red-soft'], rush: ['red-ask', 'yellow-soft'],
    mystery: ['purple-ask'], garage: ['blue-ask'], greenwave: ['green-ask'],
    vip: ['yellow-ask', 'green-soft'], lastbay: ['purple-soft'], jam: ['blue-soft', 'red-soft'],
    unlockbay: ['green-soft', 'yellow'], clear: ['red', 'green'], night: ['purple']
  }
});

module.exports={animalAudio};

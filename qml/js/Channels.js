.pragma library

// Radio Paradise channels and their Icecast stream URLs.
// See https://radioparadise.com/listen/stream-links

var streamBase = "https://stream.radioparadise.com/"
var apiBase = "https://api.radioparadise.com/api/"
var imageBase = "https://img.radioparadise.com/channels/0/"

var defaultQuality = "aac-320"
var defaultMobileQuality = "aac-128"

// "rank" orders the qualities from lowest to highest
var qualities = [
    { key: "aac-320", label: "AAC 320 kbps", rank: 3 },
    { key: "aac-128", label: "AAC 128 kbps", rank: 1 },
    { key: "mp3-192", label: "MP3 192 kbps", rank: 2 },
    { key: "flac",    label: "FLAC",         rank: 4 }
]

// What happens to a playing stream when connecting to Wi-Fi: keep its quality,
// switch to the Wi-Fi quality, or switch only when that is higher.
// Switching to mobile data always uses the mobile data quality.
var connectionChangeBehaviors = ["keep", "switch", "upgrade"]
var defaultConnectionChangeBehavior = "keep"

// Qualities available for offline cache blocks, "bitrate" as used by the block API
var cacheQualities = [
    { bitrate: 3, label: "AAC 320 kbps" },
    { bitrate: 2, label: "AAC 128 kbps" },
    { bitrate: 1, label: "AAC 64 kbps" },
    { bitrate: 4, label: "FLAC" }
]

// Live list of channels, fetched on first start and on request
var channelListUrl = apiBase + "list_chan"

function standardStreams(prefix) {
    return {
        "aac-320": streamBase + prefix + "320",
        "aac-128": streamBase + prefix + "128",
        "mp3-192": streamBase + prefix + "192",
        "flac":    streamBase + prefix + "flacm"
    }
}

// The channel list API does not include stream URLs, they are derived from the
// stream name. The Main Mix and Serenity do not follow the usual naming.
function streamsFor(streamName) {
    if (streamName === "main-mix") {
        return {
            "aac-320": streamBase + "aac-320",
            "aac-128": streamBase + "aac-128",
            "mp3-192": streamBase + "mp3-192",
            "flac":    streamBase + "flacm"
        }
    }
    if (streamName === "serenity") {
        // Serenity is only available as a single 64 kbps AAC stream
        return { "aac-64": streamBase + "serenity" }
    }
    return standardStreams(streamName + "-")
}

// The API has no descriptions, these are kept for the channels known when this was written
var descriptions = {
    0:   "Eclectic mix of rock, world, electronica and more",
    1:   "Mellower, less aggressive music",
    2:   "Heavier, more guitar-driven music",
    3:   "Global music and non-western genres",
    5:   "Exploratory and adventurous music",
    42:  "Ambient, relaxation and chill",
    945: "Americana, folk and roots"
}

function makeChannel(id, title, streamName) {
    return {
        id: id,
        title: title,
        description: descriptions[id] || "",
        streams: streamsFor(streamName)
    }
}

// Used until a list was fetched, or when fetching it never succeeded
var builtinChannels = [
    makeChannel(0,   "Main Mix",   "main-mix"),
    makeChannel(1,   "Mellow Mix", "mellow"),
    makeChannel(2,   "Rock Mix",   "rock"),
    makeChannel(3,   "Global Mix", "global"),
    makeChannel(5,   "Beyond...",  "beyond"),
    makeChannel(42,  "Serenity",   "serenity"),
    makeChannel(945, "KFAT",       "kfat")
]

// Turns a list_chan response into channels, throws when it is not usable
function parseChannelList(text) {
    var data = JSON.parse(text)
    if (!Array.isArray(data))
        throw new Error("not a list")
    var result = []
    for (var i = 0; i < data.length; i++) {
        var entry = data[i] || {}
        var id = parseInt(entry.chan, 10)
        // Only radio channels can be streamed
        if (isNaN(id) || !entry.stream_name || !entry.title
                || (entry.modes && entry.modes.type && entry.modes.type !== "radio"))
            continue
        result.push(makeChannel(id, entry.title, entry.stream_name))
    }
    if (result.length === 0)
        throw new Error("no channels")
    return result
}

function indexOfChannel(channels, channelId) {
    for (var i = 0; i < channels.length; i++) {
        if (channels[i].id === channelId)
            return i
    }
    return 0
}

// The quality actually streamed for a channel, as not every channel has every quality
function streamQuality(channel, quality) {
    if (channel.streams[quality])
        return quality
    if (channel.streams[defaultQuality])
        return defaultQuality
    for (var key in channel.streams)
        return key
    return ""
}

function streamUrl(channel, quality) {
    var key = streamQuality(channel, quality)
    return key !== "" ? channel.streams[key] : ""
}

function qualityRank(key) {
    for (var i = 0; i < qualities.length; i++) {
        if (qualities[i].key === key)
            return qualities[i].rank
    }
    return 0
}

function qualityLabel(key) {
    for (var i = 0; i < qualities.length; i++) {
        if (qualities[i].key === key)
            return qualities[i].label
    }
    if (key === "aac-64")
        return "AAC 64 kbps"    // Serenity only
    return key
}

// Formats the quality reported by the block API, e.g. "320k aac" or "flac"
function blockQualityLabel(quality) {
    var match = /^(\d+)k\s+(\w+)$/.exec(quality || "")
    if (match)
        return match[2].toUpperCase() + " " + match[1] + " kbps"
    return (quality || "").toUpperCase()
}

// Recently played songs of a channel, unlike now_playing these include the song id
function recentSongsUrl(channelId) {
    return apiBase + "nowplaying_list_v2022?chan=" + channelId + "&list_num=10"
}

// The song page on the website, with song info and listener comments
function songPageUrl(songId) {
    return "https://radioparadise.com/music/song/" + songId
}

function nowPlayingUrl(channelId) {
    return apiBase + "now_playing?chan=" + channelId
}

function imageUrl(channelId) {
    return imageBase + channelId + "/cover_512x512/0.jpg"
}

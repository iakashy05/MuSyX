package app.musyx.player.playback

import kotlin.random.Random

internal object QueueOrder {
  data class TrackKey(val song: String, val artist: String)

  fun shuffled(
    ids: Collection<String>,
    current: String?,
    random: Random = Random.Default,
    trackKey: (String) -> TrackKey = { TrackKey(it, "") },
  ): List<String> {
    val result = ArrayList<String>(ids.size)
    var previous = current?.takeIf(ids::contains)?.also(result::add)?.let(trackKey)
    val candidates = ids.filterNot { it == current }.shuffled(random).toMutableList()
    while (candidates.isNotEmpty()) {
      var best = 0
      var bestScore = -1
      // Look beyond the next entry without repeatedly walking a large library.
      for (index in 0 until minOf(16, candidates.size)) {
        val key = trackKey(candidates[index])
        val anotherSong = key.song != previous?.song
        val anotherArtist = key.artist.isEmpty() || key.artist != previous?.artist
        val score = (if (anotherSong) 2 else 0) + (if (anotherArtist) 1 else 0)
        if (score > bestScore) {
          best = index
          bestScore = score
        }
        if (score == 3) break
      }
      val chosen = candidates[best]
      val last = candidates.removeAt(candidates.lastIndex)
      if (best < candidates.size) candidates[best] = last
      result.add(chosen)
      previous = trackKey(chosen)
    }
    return result
  }

  fun normalize(ids: Collection<String>, order: List<String>): List<String> {
    val available = ids.toHashSet()
    val ordered = order.filter(available::contains).distinct()
    val used = ordered.toHashSet()
    return ordered + ids.filterNot(used::contains)
  }

  fun insert(order: List<String>, id: String, after: String?, playNext: Boolean): List<String> =
    order.toMutableList().apply { add(if (playNext) indexOf(after) + 1 else size, id) }

  fun moveUpcoming(order: List<String>, current: String?, id: String, target: String): List<String> {
    val playing = order.indexOf(current)
    val from = order.indexOf(id)
    val to = order.indexOf(target)
    if (from <= playing || to <= playing || from == to) return order
    return order.toMutableList().apply { add(to, removeAt(from)) }
  }
}

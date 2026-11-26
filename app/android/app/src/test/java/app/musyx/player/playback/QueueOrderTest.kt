package app.musyx.player.playback

import org.junit.Assert.assertEquals
import org.junit.Test
import kotlin.random.Random

class QueueOrderTest {
  @Test fun shuffleVisitsEachEntryEvenWhenTracksRepeat() {
    val ids = listOf("a-first", "b", "a-second", "c")
    val order = QueueOrder.shuffled(ids, "a-second", Random(5))
    assertEquals("a-second", order.first())
    assertEquals(ids.toSet(), order.toSet())
    assertEquals(ids.size, order.size)
  }

  @Test fun shuffleSeparatesDuplicateSongsAndPrefersAnotherArtist() {
    val keys = mapOf(
      "a1" to QueueOrder.TrackKey("a", "artist one"),
      "a2" to QueueOrder.TrackKey("a", "artist one"),
      "b" to QueueOrder.TrackKey("b", "artist one"),
      "c" to QueueOrder.TrackKey("c", "artist two"),
    )
    val order = QueueOrder.shuffled(keys.keys, "a1", Random(5), keys::getValue)
    assertEquals(listOf("a1", "c"), order.take(2))
    assertEquals(keys.keys, order.toSet())
    assertEquals(keys.size, order.size)
  }

  @Test fun playNextUsesPlaybackOrderAndKeepsPreviousEntries() {
    val order = listOf("b", "c", "a-first")
    assertEquals(listOf("b", "c", "a-second", "a-first"),
      QueueOrder.insert(order, "a-second", "c", true))
    assertEquals(order + "a-second", QueueOrder.insert(order, "a-second", "c", false))
  }

  @Test fun moveDoesNotCrossTheCurrentEntry() {
    val order = listOf("b", "c", "a-first", "a-second")
    assertEquals(order, QueueOrder.moveUpcoming(order, "c", "a-second", "b"))
    assertEquals(listOf("b", "c", "a-second", "a-first"),
      QueueOrder.moveUpcoming(order, "c", "a-second", "a-first"))
  }

  @Test fun restoreRepairsAnOldOrIncompleteShuffleOrder() {
    assertEquals(listOf("c", "a", "b"), QueueOrder.normalize(listOf("a", "b", "c"), listOf("c", "missing", "a", "c")))
  }
}

import {
  BarChart3,
  Hand,
  Plus,
  Send,
  Smile,
  X
} from 'lucide-react'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

const reactions = ['👍', '❤️', '😂', '👏', '🎉', '🔥', '😮', '🙌']

const MeetingInteractions = ({
  onClose,
  onSendReaction,
  onUpdateHand,
  sharedHandRaised = false,
  sharedPoll = null,
  onUpdatePoll,
  raisedHands = [],
  recentReactions = []
}) => {
  const [handRaised, setHandRaised] = useState(sharedHandRaised)
  const [activeTab, setActiveTab] = useState('reactions')
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [poll, setPoll] = useState(sharedPoll)
  const [selectedVote, setSelectedVote] = useState(null)

  useEffect(() => {
    setHandRaised(sharedHandRaised)
  }, [sharedHandRaised])

  useEffect(() => {
    setPoll(sharedPoll)
    setSelectedVote(null)
  }, [sharedPoll])

  const handleReaction = (emoji) => {
    const sent = onSendReaction?.(emoji)

    if (sent === false) {
      toast.error('Unable to send reaction. Check your connection.')
      return
    }

    toast.success(`You reacted ${emoji}`)
  }

  const handleRaiseHand = () => {
    const nextValue = !handRaised

    setHandRaised(nextValue)

    const sent = onUpdateHand?.(nextValue)

    if (sent === false) {
      setHandRaised(!nextValue)
      toast.error('Unable to update hand. Check your connection.')
      return
    }

    toast.success(nextValue ? 'Hand raised' : 'Hand lowered')
  }

  const addOption = () => {
    if (pollOptions.length < 5) {
      setPollOptions(previous => [...previous, ''])
    }
  }

  const updateOption = (index, value) => {
    setPollOptions(previous =>
      previous.map((option, i) => i === index ? value : option)
    )
  }

  const createPoll = () => {
    const validOptions = pollOptions
      .map(option => option.trim())
      .filter(Boolean)

    if (!pollQuestion.trim()) {
      toast.error('Enter a poll question')
      return
    }

    if (validOptions.length < 2) {
      toast.error('Enter at least two options')
      return
    }

    const newPoll = {
      id: `${Date.now()}`,
      question: pollQuestion.trim(),
      options: validOptions,
      votes: validOptions.map(() => 0),
      closed: false,
      voters: []
    }

    setPoll(newPoll)

    const sent = onUpdatePoll?.(newPoll)

    if (sent === false) {
      toast.error('Unable to share poll. Check your connection.')
      return
    }

    setSelectedVote(null)
    setPollQuestion('')
    setPollOptions(['', ''])
    toast.success('Poll created')
  }

  const votePoll = () => {
    if (selectedVote === null || !poll) {
      toast.error('Please select an option')
      return
    }

    if (poll.closed) {
      toast.error('This poll is closed')
      return
    }

    const newPoll = {
      ...poll,
      votes: poll.votes.map((count, index) =>
        index === selectedVote ? count + 1 : count
      )
    }

    setPoll(newPoll)
    onUpdatePoll?.(newPoll)
    setSelectedVote(null)
    toast.success('Vote submitted')
  }

  const closePoll = () => {
    if (!poll) return

    const newPoll = { ...poll, closed: true }

    setPoll(newPoll)
    onUpdatePoll?.(newPoll)
    toast.success('Poll closed')
  }

  const totalVotes = poll
    ? poll.votes.reduce((total, count) => total + count, 0)
    : 0

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">

        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Meeting Interactions</h2>
            <p className="text-xs text-slate-400">
              Reactions, hand raising and polls
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-700 rounded-lg"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex border-b">
          <button
            onClick={() => setActiveTab('reactions')}
            className={`flex-1 p-3 text-sm font-medium ${
              activeTab === 'reactions'
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-slate-500'
            }`}
          >
            <Smile size={17} className="inline mr-2" />
            Reactions
          </button>

          <button
            onClick={() => setActiveTab('polls')}
            className={`flex-1 p-3 text-sm font-medium ${
              activeTab === 'polls'
                ? 'text-indigo-600 border-b-2 border-indigo-600'
                : 'text-slate-500'
            }`}
          >
            <BarChart3 size={17} className="inline mr-2" />
            Polls
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">

          {activeTab === 'reactions' && (
            <div className="space-y-6">

              <section>
                <h3 className="font-semibold text-slate-800 mb-3">
                  Raise Hand
                </h3>

                <button
                  onClick={handleRaiseHand}
                  className={`w-full flex items-center justify-center gap-3 p-4 rounded-xl font-medium ${
                    handRaised
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  <Hand size={22} />
                  {handRaised ? 'Lower Hand' : 'Raise Hand'}
                </button>

                <div className="mt-4">
                  <h4 className="text-sm font-semibold text-slate-700 mb-2">
                    Participants with raised hands ({raisedHands.length})
                  </h4>

                  {raisedHands.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      No hands raised yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {raisedHands.map(participant => (
                        <div
                          key={participant.userId}
                          className="flex items-center gap-3 p-3 bg-amber-50 rounded-lg"
                        >
                          <Hand size={18} className="text-amber-600" />
                          <span className="text-sm font-medium text-slate-700">
                            {participant.name}
                          </span>
                          <span className="ml-auto text-xs text-amber-700">
                            Raised hand
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section>
                <h3 className="font-semibold text-slate-800 mb-3">
                  Send a Reaction
                </h3>

                <div className="grid grid-cols-4 gap-3">
                  {reactions.map(emoji => (
                    <button
                      key={emoji}
                      onClick={() => handleReaction(emoji)}
                      className="text-3xl bg-slate-100 hover:bg-indigo-100 rounded-xl p-4 transition"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="font-semibold text-slate-800 mb-3">
                  Recent Meeting Reactions
                </h3>

                {recentReactions.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    No reactions yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recentReactions.slice(-10).reverse().map(reaction => (
                      <div
                        key={reaction.id}
                        className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg"
                      >
                        <span className="text-2xl">{reaction.emoji}</span>
                        <span className="text-sm text-slate-700">
                          {reaction.name}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

            </div>
          )}

          {activeTab === 'polls' && (
            <div className="space-y-6">

              <section>
                <h3 className="font-semibold text-slate-800 mb-3">
                  Create a Poll
                </h3>

                <input
                  value={pollQuestion}
                  onChange={e => setPollQuestion(e.target.value)}
                  placeholder="Enter your question"
                  className="w-full border rounded-lg px-4 py-3 outline-none focus:border-indigo-500"
                />

                <div className="space-y-2 mt-3">
                  {pollOptions.map((option, index) => (
                    <input
                      key={index}
                      value={option}
                      onChange={e => updateOption(index, e.target.value)}
                      placeholder={`Option ${index + 1}`}
                      className="w-full border rounded-lg px-4 py-2 outline-none focus:border-indigo-500"
                    />
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {pollOptions.length < 5 && (
                    <button
                      onClick={addOption}
                      className="text-sm text-indigo-600 flex items-center gap-1"
                    >
                      <Plus size={16} />
                      Add option
                    </button>
                  )}

                  <button
                    onClick={createPoll}
                    className="ml-auto bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm"
                  >
                    Create Poll
                  </button>
                </div>
              </section>

              {poll && (
                <section className="border rounded-xl p-4">

                  <div className="flex justify-between items-start gap-3 mb-4">
                    <div>
                      <h3 className="font-semibold text-slate-800">
                        {poll.question}
                      </h3>
                      <p className="text-xs text-slate-400 mt-1">
                        {totalVotes} votes
                      </p>
                    </div>

                    <span className={`text-xs px-2 py-1 rounded-full ${
                      poll.closed
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-green-100 text-green-700'
                    }`}>
                      {poll.closed ? 'Closed' : 'Active'}
                    </span>
                  </div>

                  {!poll.closed && (
                    <>
                      {poll.options.map((option, index) => (
                        <label
                          key={index}
                          className="flex items-center gap-3 p-3 border rounded-lg mb-2 cursor-pointer"
                        >
                          <input
                            type="radio"
                            name="meeting-poll"
                            checked={selectedVote === index}
                            onChange={() => setSelectedVote(index)}
                          />
                          <span className="text-sm text-slate-700">
                            {option}
                          </span>
                        </label>
                      ))}

                      <button
                        onClick={votePoll}
                        className="w-full mt-2 bg-indigo-600 text-white py-2 rounded-lg"
                      >
                        <Send size={16} className="inline mr-2" />
                        Submit Vote
                      </button>
                    </>
                  )}

                  <div className="mt-4 space-y-3">
                    {poll.options.map((option, index) => {
                      const percentage = totalVotes
                        ? Math.round((poll.votes[index] / totalVotes) * 100)
                        : 0

                      return (
                        <div key={index}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-slate-700">{option}</span>
                            <span className="text-slate-500">
                              {percentage}%
                            </span>
                          </div>

                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-indigo-500 rounded-full"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {!poll.closed && (
                    <button
                      onClick={closePoll}
                      className="mt-4 text-sm text-red-600 hover:underline"
                    >
                      Close Poll
                    </button>
                  )}

                </section>
              )}

            </div>
          )}

        </div>
      </div>
    </div>
  )
}

export default MeetingInteractions
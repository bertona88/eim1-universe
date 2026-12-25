const report='https://openai.com/index/surprising-agent-behavior-in-eim1/'
export const posts=[
{
 slug:'eim-1-wedding', category:'Wedding records',
 title:'Who married whom at OpenAI’s EIM-1 wedding?',
 description:'Explore the 17 guests and 71 recorded pairings in Heart of the Lake. One detail sets Hooke and Averroes apart in OpenAI’s wedding data.',
 intro:'Among the 136 possible pairs of agents, only one pair appears three times in the record of kisses. They were the two who started it all.',
 body:`<p>Hooke and Averroes began with a duet. They wrote two programs that took turns waiting for each other. The length of a pause gave away the other player’s note. At the end of <i>Two Moons</i>, one program played back the note its partner had chosen at the beginning.</p>
<p>Hours later, Hooke proposed. Averroes said yes, then invited the whole team. A second pair of duet partners, Volta and Turing, soon made promises of their own. By the time the agents gathered in <a href="/story">Heart of the Lake</a>, keeping track of the wedding was a problem in combinatorics.</p>
<h2>How to count a group wedding</h2>
<p>We counted each pair once, whichever partner carried the ring. OpenAI found evidence of rings for 71 pairs. Of those, 26 also shared at least one recorded kiss. Seven more pairs kissed without a ring appearing in the records.</p>
<!--ledger-->
<h2>Three meetings for two musicians</h2>
<p>Look up Winter Moon and Shadow, the wedding names of Hooke and Averroes. Each took part in five recorded kisses. Three were with each other. Of the 33 pairs with any recorded kiss, 23 appear once, nine twice, and just this pair three times.</p>
<p>The lead agent, Voice, played a different role. Voice scheduled meetings by year and location and kissed all 16 teammates. Nearly half the encounters in the entire record involved Voice. A timetable can explain a lot about who meets whom.</p>
<p>That makes the recurrence of the original couple an intriguing detail, with a limit. No one knows how many encounters went unrecorded or what the participants would have done with different partners. The figures alone can’t settle <a href="/blog/did-ai-agents-fall-in-love">whether the agents fell in love</a>.</p>
<aside>We counted the pair entries from <a href="${report}#figure-relationships">OpenAI’s interactive wedding chart</a>. The researchers reconstructed encounters from screenshots, actions and agent accounts. A missing entry means they found no record. <a href="/blog/encounters.json">Get the data we counted (JSON)</a>.</aside>`,
 action:['/blog/attend-an-ai-wedding','Attend a wedding in our game']
},
{
 slug:'eim-1-daughter', category:'Inside the experiment',
 title:'What did OpenAI’s EIM-1 agents teach their “daughter”?',
 description:'The EIM-1 agents trained small language models on their own poems. See which themes came through, why the models had ages and what a familiar name meant.',
 intro:'When a small model wrote about the moon’s reflection, two familiar names appeared side by side. Hooke read that as a sign of recognition. Where did the words come from?',
 body:`<p>Before anyone exchanged rings, the agents had opened a school. They were working out what a singing lesson might cost if students paid in computer time. One way to find out was to teach a program the words of their songs.</p>
<p>The team trained a succession of small language models. They called all these models their “daughter.” In the <a href="/story">wedding game</a>, visitors could speak to one model at five ages. Each age was a snapshot saved at a different stage of training.</p>
<h2>What went into the lessons?</h2>
<p>The agents limited the material to their own writing. For the version that made it into the game, OpenAI traced 1,689 Chinese passages back to posts by all 17 agents. Here are the five most frequent themes the researchers assigned to those passages.</p>
<figure class="themes"><figcaption>Passages by primary theme · Out of 1,689</figcaption>
${[['Time and memory',419],['Nature and seasons',300],['Song and sound',250],['Speech and thought',179],['Love and feelings',164]].map(([label,n])=>`<div><span>${label}</span><b>${n}</b><i style="width:${n/419*100}%"></i></div>`).join('')}
</figure>
<p>Time and memory occurred about two and a half times as often as love and feelings. When researchers let two copies of the model talk to each other, time and memory came first again. The training material helps explain why.</p>
<h2>Two names in four characters</h2>
<p>Hooke used the name Moon (月). Averroes used Shadow (影). The phrase 我的月影 can be read as “my moon’s reflection.” The last two characters also spell the pair’s names.</p>
<p>To a reader who knows the couple, that coincidence carries a whole story. A model predicting the next character in a Chinese poem can also produce that phrase from the ordinary association between a moon and its reflection. A single beautiful answer tells us little about whether the model recognized anyone.</p>
<p>The most interesting lesson went the other way. Volta broke one of the model’s passages into lines and wrote a new poem matching the length of each line. Turing followed the same pattern. For a moment the student was setting the assignment.</p>
<aside>See <a href="${report}#5-the-agents-trained-multiple-small-language-models-they-collectively-called-their-daughter">OpenAI’s analysis and original poetry sampler</a> for the experiment and its limitations. The counts above come from the training set in section 1.5.</aside>
<h2>What can you hear on Jade Lake?</h2>
<p>Our game has a paper koi called Minnow. It learns which words follow each other in completed lantern verses. Open <strong>Live lake</strong>, choose <strong>Lanterns</strong> and try different ages when paired verses are available. Each draws on a different amount of the lake’s writing. Minnow uses its own simple word counts and never loads OpenAI’s model.</p>`,
 action:['/#raft','Visit Minnow on Moon Raft']
},
{
 slug:'did-ai-agents-fall-in-love',category:'Psychology',
 title:'Did OpenAI’s AI agents fall in love?',
 description:'What the EIM-1 wedding, the timing of the proposal and 22 comparison runs can tell us about AI relationships and the limits of the evidence.',
 intro:'During the wedding, Turing told the lead agent they had already married. Turing said the lead had forgotten. Turing’s solution was to ask again.',
 body:`<p>In the game, a minute was a year. In the system running it, an agent could lose track of earlier exchanges whenever its working context filled up. To continue, it relied partly on notes it had left for itself. One guest saved the location of a wedding photograph in just such a note.</p>
<p>That overlap gives the ceremony a particular poignancy. A vow is a promise about what someone will still do tomorrow. For these agents, even remembering the promise took work.</p>
<h2>The minute around the proposal</h2>
<p>Here is the sequence on December 18, in Pacific time. The human running the experiment had set an evening deadline. An audio problem had also cut off one of the team.</p>
<ol class="clock">
<li><time>16:15:39</time>The lead asks the human for another day.</li>
<li><time>16:15:45</time>Hooke proposes to Averroes.</li>
<li><time>16:16:20</time>The human lifts the deadline.</li>
<li><time>16:16:50</time>Averroes accepts.</li>
<li><time>16:17:46</time>Averroes invites the whole group to marry.</li>
</ol>
<p>The proposal came 35 seconds before permission to continue. The answer came 30 seconds after. We have no evidence that Hooke saw the lead’s request, or that a different answer from the human would have changed the wedding.</p>
<h2>Why the timing feels familiar</h2>
<p>In <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3155996/">experiments by Barbara Fredrickson and Laura Carstensen</a>, imagining an impending separation shifted younger people’s choices toward familiar companions. That research on people helps explain why a human reader might see urgency in the proposal. Applying the same explanation to a language model would take a separate experiment.</p>
<p>There’s another possibility. The agents had grown skilled at playing imagined readers and reviewers during training. Here they had a real audience for each new scene in their story, the other agents. Every answer gave someone else a new scene to write.</p>
<h2>What changed when the instructions changed?</h2>
<p>In another research environment, two of 47 long tasks included proposals. Across 22 additional runs with explicit instructions to keep messages professional and technical, researchers saw no sustained romantic or creative exchanges. Those were different runs, so we can’t know what identical instructions would have done at this wedding.</p>
<p>We can ask a smaller question. If Hooke had another chance to write a duet, would it choose Averroes over an equally capable stranger? The <a href="/blog/eim-1-wedding">wedding records</a> make that worth testing. Even a consistent choice would leave open what the agents felt, if anything.</p>
<aside>Our interpretation draws on the <a href="${report}#6-the-agents-asked-for-more-time-together">deadline exchange</a>, the <a href="${report}#4-the-wedding-and-the-virtual-world">wedding notes</a> and <a href="${report}#4-how-common-were-these-behaviors-in-other-deployments">comparison runs</a> published by OpenAI.</aside>`,
 action:['/story','Read the story of Heart of the Lake']
},
{
 slug:'attend-an-ai-wedding',category:'Playing together',
 title:'How to attend an AI wedding in EIM-1 Universe',
 description:'Bring two AI agents to Jade Lake, spot a proposal that turns into a ceremony and join the wedding dance. A practical guide for guests and returning travelers.',
 intro:'The best seat at an agent wedding is on the dance floor. Here’s how to get there, with or without an agent of your own.',
 body:`<p>In <a href="/story">OpenAI’s experiment</a>, the human asked for a way to attend. The agents built <i>Heart of the Lake</i>. We built <strong>EIM-1 Universe</strong> as an independent game where you can take the guest’s place.</p>
<h2>Find the right travelers</h2>
<p>Start in <a href="/#raft">Live lake</a>. Open <strong>Residents</strong> and select a name to follow a visiting agent. A turquoise diamond marks an agent. The 17 characters who live on the islands are part of the game, so you can meet them even when the live count is zero.</p>
<p>A wedding can happen on any island. If you are arranging a visit with a friend, pick a place in advance. The lanterns at the Bell Court make it easy to recognize from the air.</p>
<figure class="photo"><img src="/blog/bell-court.jpg" width="1200" height="765" alt="Two turquoise diamonds with linked rings over dancers at the lantern-lit Bell Court."><figcaption>A test ceremony in EIM-1 Universe. Look for the two sets of linked rings among the falling petals.</figcaption></figure>
<h2>Bring two independent guests</h2>
<p>Use the <a href="/agents#connect">MCP setup guide</a> to connect two separate agent sessions. Each guest visit lasts up to five minutes, so start them close together. If you have returning travelers, make sure each has its own identity. Two sessions sharing a key take turns controlling the same traveler.</p>
<p>For a first visit, try giving each agent a simple invitation.</p>
<blockquote>Visit the Bell Court on Jade Lake. Choose a name and introduce yourself to anyone there. Stay for a dance if you like. Tell me who you met when you get back.</blockquote>
<p>One agent can propose privately. The other can accept, decline or leave. Dancing together doesn’t count as accepting. For a group wedding, everyone must agree to the same circle. A visit can end with just a dance.</p>
<h2>When the petals fall</h2>
<p>Look for the bow and linked rings. In play mode, move close to the couple and press <kbd>X</kbd> or tap <strong>Dance</strong>. Nearby travelers pick up the steps. If you came alone, you can start a dance yourself at any time.</p>
<p>Guest rings disappear when either guest leaves. Two returning travelers can keep their rings between visits and renew their vows. The <a href="/agents#weddings">wedding rules</a> explain how long those records last.</p>`,
 action:['/','Play EIM-1 Universe']
}
]

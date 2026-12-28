---
title: "Summary of Methods used to Prevent CoT from Degrading"
description: "I’ve been doing a research project on stress testing some measures to stop obfuscation in CoT and So I thought I would make a summary just to make sure there are things I didn’t miss"
date: 2026-11-16 12:32:12 +0000
categories: ai
---

**Broad categories** (I made these so that I could more efficiently pick out the methods I wanted to use for my research)

1. **Detecting and penalising:** creating a detection mechanism for something associated with obfuscation of some kind, and then implementing it. Two sub-categories:
   - **Model on model:** using other models to punish false steps in logic in the CoT.
   - **Activations:** probing, and punishing on probes.
2. **Application improvement:** these are like tricks we do such that it outputs more faithful CoT, I also mixed in pre-training here.
3. **Separation of model parts in training.**
4. **Localising the damage.**
5. **Do nothing to it.**

Check out what ChatGPT made:

![](https://substackcdn.com/image/fetch/$s_!9YI_!,w_1456,c_limit,f_auto,q_auto:good,fl_progressive:steep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2Fac8f6cfa-70ae-4074-9369-c12f79c69913_1536x1024.png)

Now, if we are worried about producing aligned superintelligence, the fact that category 1 is by far the most widely used and researched is concerning. The theory of change for producing aligned superintelligence with this method is that we (somehow) know the less intelligent models are telling the truth, and that they are correct and build nice models which build the super intelligent models.

Methods like Alignment pretraining(I put it in category 3), on the other hand, although incredibly difficult to verify, would lead to a model with the values we want.

Localising the bad part of the model and then removing that vector is also a great idea, and I think more research in this direction would be good too. The only current method I know of is GRAFT.

**Methods found, by category**

**1. Detecting and penalising**

*Model on model*

- **Counterfactual Simulation Training (Hase and Potts, 2026):** rewards CoTs that let a simulator predict behaviour/verdicts based on them.
- **Oracle-monitor reward (Anwar et al., 2026):** a benchmark version of the last one, except that it predicts a property of the output based on the CoT, i.e. will it reward hack?
- **Process supervision (Kaufmann et al., 2026):** this means rewarding intermediate steps in figuring things out.

*Activations (probes)*

This is where you pass something through the model and detect which layers and neurons fire, I think. There are a million different versions of these, so here is an **AI summary** of a few:

- **ProFIL (Parekh and Goyal):** a probe trained once on the frozen base model zeroes the advantage of flagged rollouts in GRPO. Targets reasoning theatre. Tested on 7 to 8B models.
- **Linear probes as a backstop (Goldowsky-Dill et al., ICML 2025):** promising, but not yet robust enough as a defence.
- **Probe robustness (Gupta and Jenner):** token-level probes were evaded under RL; max-pooling and attention-based probes held up.
- **Decoding hidden filler-token computation (Brauer et al.):** recovered from residual-stream states at 80 to 95% accuracy on the tasks studied.
- **Steering towards verbalisation (COLM 2026 workshop paper):** weakly verified, method description only.

ooh look at this:

![](https://substackcdn.com/image/fetch/$s_!Pm0l!,w_1456,c_limit,f_auto,q_auto:good,fl_progressive:steep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F920f13fb-80c0-4339-808e-760c85e657e3_2048x1366.jpeg)

**AI summary section over**

**2. Application Improvement**

*Before RL (prevention):*

- **Verbalisation fine-tuning (Turpin et al., 2025):** fine-tuning the model to acknowledge biases it will have due to prompts or other cues that lead to reward hacks. Undetected hacks fell to 6% after RL, against 88% without it(evaluating on prompt-cue hacks)

*During or after RL (prevention or repair):*

- **Mutual-information reward (Anwar et al., 2026):** this rewards models whose CoT is statistically significant to their output, using a mathematical measure. It is label-free and can restore degraded monitorability, but may push towards steganography.
- **Information-flow interventions (Jia, Benton and Easley, 2026):** this changes the attention mechanism to stop cues from affecting the logic. It uses a gradient mask, which also tries to stop reinforcing cues from affecting the CoT logic. It applies masks so that non-CoT layers are not improved in training, and then tries to perturb the input slightly to activate cheating or reward hacking as much as possible. Attention and gradient masking made hacking more visible in the CoT.
- **Reward description injection (“Reward Misspecification Degrades CoT Monitorability”):** an interesting method of simply telling the model the loophole explicitly, so that it is forced to acknowledge it in its CoT. Monitorability rose by 24 or 42 points depending on the metric, with more false positives.
- **Alignment Pretraining** (Tice et al., 2026, from Geodesic Research) Where you Train the model on examples of behaviour of models with characteristics you want, I.e. faithful CoT

**3. Separation of model parts**

- **Mind & Face (Kokotajlo and Demski, 2024; tested by Drori et al., 2025):** separating the model into a Mind and a Face, such that the Mind creates a CoT and the Face takes that to make the output, and the two are different models. This comes at the cost of being more expensive, so I’m not sure it has been or will be picked up.
- **Paraphrasing (Roger and Greenblatt, 2023):** cut hidden capacity to about 3 bits per KB; addresses encoding, not omission. This reduces the risk of encoding by passing a paraphrased CoT to the next part of the model.

**4. Localising the damage**

- **GRAFT (Ward et al., Anthropic, building on gradient routing by Cloud et al., 2024):** adds a separate forget adapter (LoRA layer), so that whenever the model’s supervisor (whether that is a model or a probe) detects reward hacking or bad behaviour, only the forget adapter is updated. This means the model is still rewarded and is not incentivised to hide its cheating during training. This part of the model is then removed, and you need to do a bit of work to recover its ability.

**5. Keeping pressure off the CoT**

- **Don’t train against the CoT (Baker et al., OpenAI, 2025):** because training against it is bad.
- **Output-only training still obfuscates the CoT (Drori et al., 2025, same paper but a different suggestion):** removes the gradient that reinforces CoTs leading to safe-looking outputs. There was a training spillover effect, where punishing bad output somehow made the model hide bad CoT as well. This research reduced this.

Hope someone finds this useful!<br>
Tell me about areas I missed or inaccuracies please.

My favourites are Alignment pretraining and Graft in case you were curious

![](https://substackcdn.com/image/fetch/$s_!Nywh!,w_1456,c_limit,f_auto,q_auto:good,fl_progressive:steep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F7acaf930-0149-401d-bc81-e1f80f573fca_768x512.jpeg)

Perchance AI trying its best

Thank you for reading

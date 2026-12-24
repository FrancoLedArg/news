import { $getState, defineExtension } from "lexical";

import { EmbedCard } from "../_components/EmbedCard";
import { PhotoCard } from "../_components/PhotoCard";
import { QuestionCard } from "../_components/QuestionCard";
import { QuoteCard } from "../_components/QuoteCard";

import {
  CardNode,
  CardsExtension,
  cardStates,
  photoState,
} from "./cardsExtension";

// Lexical has a "quote" of its own, which a pasted one becomes.
export class QuoteCardNode extends CardNode {
  $config() {
    return this.config("quote-card", {
      extends: CardNode,
      stateConfigs: [
        { flat: true, stateConfig: cardStates.text },
        { flat: true, stateConfig: cardStates.author },
      ],
    });
  }

  getWords() {
    return [
      $getState(this, cardStates.text),
      $getState(this, cardStates.author),
    ];
  }

  decorate() {
    return (
      <QuoteCard
        nodeKey={this.getKey()}
        text={$getState(this, cardStates.text)}
        author={$getState(this, cardStates.author)}
      />
    );
  }
}

export class QuestionNode extends CardNode {
  $config() {
    return this.config("question", {
      extends: CardNode,
      stateConfigs: [{ flat: true, stateConfig: cardStates.text }],
    });
  }

  getWords() {
    return [$getState(this, cardStates.text)];
  }

  decorate() {
    return (
      <QuestionCard
        nodeKey={this.getKey()}
        text={$getState(this, cardStates.text)}
      />
    );
  }
}

export class EmbedNode extends CardNode {
  $config() {
    return this.config("embed", {
      extends: CardNode,
      stateConfigs: [{ flat: true, stateConfig: cardStates.url }],
    });
  }

  getWords() {
    return [$getState(this, cardStates.url)];
  }

  decorate() {
    return (
      <EmbedCard
        nodeKey={this.getKey()}
        url={$getState(this, cardStates.url)}
      />
    );
  }
}

export class PhotoNode extends CardNode {
  $config() {
    return this.config("photo", {
      extends: CardNode,
      stateConfigs: [
        { flat: true, stateConfig: photoState },
        { flat: true, stateConfig: cardStates.caption },
      ],
    });
  }

  getWords() {
    return [$getState(this, cardStates.caption)];
  }

  decorate() {
    return (
      <PhotoCard
        nodeKey={this.getKey()}
        photo={$getState(this, photoState)}
        caption={$getState(this, cardStates.caption)}
      />
    );
  }
}

export const CardNodesExtension = defineExtension({
  name: "botica/card-nodes",
  nodes: () => [QuoteCardNode, QuestionNode, EmbedNode, PhotoNode],
  dependencies: [CardsExtension],
});

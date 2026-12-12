import { Injectable } from '@nestjs/common';
import type { Types } from 'telegraf';
import {
  ITextCommandHandler,
  TextCommandContext,
} from 'src/telegram/telegram.types';
import { formatUsernameForDisplay } from '../command.helpers';
import {
  LeaderboardEntry,
  buildHateEmptyMessage,
  buildHateLeaderboardMessage,
} from '../../dictionary/leaderboard.dictionary';
import { BaseKarmaCommandHandler } from './base.karma.command.handler';

type ExtraReplyMessage = Types.ExtraReplyMessage;

@Injectable()
export class HateCommandHandler
  extends BaseKarmaCommandHandler
  implements ITextCommandHandler
{
  command = 'hate';

  async execute(ctx: TextCommandContext): Promise<void> {
    const language = ctx.language;

    const hatedUsers = await this.karmaService.getTopKarma({
      groupId: ctx.chat.id,
      ascending: true,
      limit: 10,
    });

    const keyboard = this.keyboardService.getGroupWebAppKeyboard(
      ctx.chat,
      language,
    );
    const extra: ExtraReplyMessage = {};
    if (keyboard) {
      extra.reply_markup = keyboard.reply_markup;
    }

    if (hatedUsers.length === 0) {
      this.messageQueueService.addMessage(
        ctx.chat.id,
        buildHateEmptyMessage(language),
        extra,
      );
      return;
    }

    const entries: LeaderboardEntry[] = hatedUsers.map((userKarma, index) => ({
      position: index + 1,
      name: formatUsernameForDisplay(userKarma.user),
      value: userKarma.karma,
    }));

    const message = buildHateLeaderboardMessage(language, entries);

    this.messageQueueService.addMessage(ctx.chat.id, message, extra);
  }
}

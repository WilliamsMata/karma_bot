import { Injectable, OnModuleInit, BadRequestException } from '@nestjs/common';
import NodeCache from 'node-cache';
import type { Types } from 'telegraf';
import { TextCommandContext } from '../telegram.types';
import { SupportedLanguage } from '../../groups/group-settings.service';
import {
  buildKarmaBotWarning,
  buildKarmaCooldownMessage,
  buildKarmaSuccessMessage,
} from '../dictionary/karma-message.dictionary';
import { BaseKarmaCommandHandler } from '../commands/handlers/base.karma.command.handler';
import { ReplyRequiredGuard } from '../guards/reply-required.guard';
import { SelfInteractionGuard } from '../guards/self-interaction.guard';
import { BotInteractionGuard } from '../guards/bot-interaction.guard';
import { CooldownGuard } from '../guards/cooldown.guard';
import { TelegramGuard } from '../guards/telegram.guard';

type ExtraReplyMessage = Types.ExtraReplyMessage;

const karmaCooldownCache: NodeCache = new NodeCache();
const KARMA_REGEX = /(^|\s)(\+|-)1(\s|$)/;

@Injectable()
export class KarmaMessageHandler
  extends BaseKarmaCommandHandler
  implements OnModuleInit
{
  command = /^$/;

  constructor() {
    super();
  }

  onModuleInit() {
    this.guards = [
      new ReplyRequiredGuard(),
      new SelfInteractionGuard(),
      new BotInteractionGuard(buildKarmaBotWarning),
      new CooldownGuard(
        karmaCooldownCache,
        this.messageQueueService,
        buildKarmaCooldownMessage,
      ),
    ] as TelegramGuard[];
  }

  public isApplicable(text: string): boolean {
    return KARMA_REGEX.test(text);
  }

  public async execute(ctx: TextCommandContext): Promise<void> {
    const language = ctx.language;

    try {
      const sender = ctx.from;
      const receiver = ctx.message.reply_to_message!.from!;
      const chat = ctx.chat;
      const cooldownSeconds = ctx.groupSettings?.cooldownSeconds ?? 60;

      const match = ctx.message.text.match(KARMA_REGEX)!;
      const karmaValue = match[2] === '+' ? 1 : -1;

      const result = await this.karmaService.updateKarma({
        senderData: sender,
        receiverData: receiver,
        chatData: chat,
        incValue: karmaValue,
        context: {
          messageId: ctx.message.message_id,
          messageDate: ctx.message.date,
        },
        language: language,
      });

      const cacheKey = this.getCooldownCacheKey(chat.id, sender.id);
      karmaCooldownCache.set(cacheKey, true, cooldownSeconds);

      this.sendSuccessResponse(
        ctx,
        language,
        result.receiverName,
        result.newKarma,
      );
    } catch (error) {
      if (error instanceof BadRequestException) {
        await ctx.reply(error.message, {
          reply_parameters: { message_id: ctx.message.message_id },
        });
        return;
      }
      this.logger.error(
        `Error in karma update flow for message ${ctx.message.message_id}`,
        error,
      );
    }
  }

  private getCooldownCacheKey(chatId: number, userId: number): string {
    return `${chatId}:${userId}`;
  }

  private sendSuccessResponse(
    ctx: TextCommandContext,
    language: SupportedLanguage,
    receiverName: string,
    newKarma: number,
  ): void {
    const keyboard = this.keyboardService.getGroupWebAppKeyboard(
      ctx.chat,
      language,
    );

    const extra: ExtraReplyMessage = {};
    if (keyboard) {
      extra.reply_markup = keyboard.reply_markup;
    }

    const message = buildKarmaSuccessMessage(language, {
      receiverName,
      newKarma,
    });
    this.messageQueueService.addMessage(ctx.chat.id, message, extra);
  }
}
